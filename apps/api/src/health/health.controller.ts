import { Controller, Get, HttpStatus, Inject, Res } from '@nestjs/common';
import type { HealthLiveResponse, HealthReadyResponse } from '@orbyze/contracts';
import type { ApiEnv } from '../config/env.js';
import { API_ENV_TOKEN, HEALTH_PROBES_TOKEN, type HealthProbes } from './dependencies.service.js';

interface HttpJsonResponse {
  status(code: number): { json(body: unknown): void };
}

@Controller('health')
export class HealthController {
  constructor(
    @Inject(API_ENV_TOKEN) private readonly env: ApiEnv,
    @Inject(HEALTH_PROBES_TOKEN) private readonly probes: HealthProbes,
  ) {}

  @Get('live')
  getLive(): HealthLiveResponse {
    return {
      status: 'ok',
      service: 'api',
    };
  }

  @Get('ready')
  async getReady(@Res() res: HttpJsonResponse): Promise<void> {
    const timeoutMs = Math.min(this.env.HEALTH_CHECK_TIMEOUT_MS, 2000);
    const [databaseUp, queueUp] = await Promise.all([
      this.probes.checkDatabase(timeoutMs),
      this.probes.checkQueue(timeoutMs),
    ]);

    if (!databaseUp) {
      const body: HealthReadyResponse = {
        status: 'unavailable',
        database: 'down',
      };
      res.status(HttpStatus.SERVICE_UNAVAILABLE).json(body);
      return;
    }

    if (!queueUp) {
      const body: HealthReadyResponse = {
        status: 'degraded',
        database: 'up',
        queue: 'down',
      };
      res.status(HttpStatus.OK).json(body);
      return;
    }

    const body: HealthReadyResponse = {
      status: 'ok',
      database: 'up',
      queue: 'up',
    };
    res.status(HttpStatus.OK).json(body);
  }

  @Get('read')
  async getReadProbe(@Res() res: HttpJsonResponse): Promise<void> {
    const timeoutMs = Math.min(this.env.HEALTH_CHECK_TIMEOUT_MS, 2000);
    const probe = await this.probes.readDatabaseProbe(timeoutMs);

    if (!probe.reachable) {
      res.status(HttpStatus.SERVICE_UNAVAILABLE).json({
        code: 'DATABASE_UNAVAILABLE',
        retryable: true,
      });
      return;
    }

    res.status(HttpStatus.OK).json({
      status: 'ok',
      database: 'up',
      serverTimeUtc: probe.serverTimeUtc,
    });
  }
}
