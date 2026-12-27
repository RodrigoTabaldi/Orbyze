import { Body, Controller, HttpStatus, Inject, Post, Res } from '@nestjs/common';
import { z } from 'zod';
import type { QueueUnavailableError } from '@orbyze/contracts';
import {
  QUEUE_NAMES,
  contentIndexJobSchema,
  radarCollectJobSchema,
} from '@orbyze/contracts/queues';
import type { ApiEnv } from '../config/env.js';
import {
  API_ENV_TOKEN,
  HEALTH_PROBES_TOKEN,
  type HealthProbes,
} from '../health/dependencies.service.js';

interface HttpJsonResponse {
  status(code: number): { json(body: unknown): void };
}

const createJobBodySchema = z.discriminatedUnion('queue', [
  z.object({
    queue: z.literal(QUEUE_NAMES.RADAR_COLLECT),
    payload: radarCollectJobSchema,
  }),
  z.object({
    queue: z.literal(QUEUE_NAMES.CONTENT_INDEX),
    payload: contentIndexJobSchema,
  }),
]);

@Controller('api/v1/jobs')
export class JobsController {
  constructor(
    @Inject(API_ENV_TOKEN) private readonly env: ApiEnv,
    @Inject(HEALTH_PROBES_TOKEN) private readonly probes: HealthProbes,
  ) {}

  @Post()
  async createJob(@Body() body: unknown, @Res() res: HttpJsonResponse): Promise<void> {
    const parsed = createJobBodySchema.safeParse(body);
    if (!parsed.success) {
      res.status(HttpStatus.BAD_REQUEST).json({
        code: 'INVALID_JOB_PAYLOAD',
        message: 'Informe uma fila válida e um payload compatível.',
      });
      return;
    }

    const timeoutMs = Math.min(this.env.HEALTH_CHECK_TIMEOUT_MS, 2000);
    try {
      const queued = await this.probes.enqueueJob(
        parsed.data.queue,
        parsed.data.payload,
        timeoutMs,
      );
      res.status(HttpStatus.ACCEPTED).json({
        status: 'queued',
        queue: queued.queue,
        jobId: queued.jobId,
      });
    } catch {
      const errorBody: QueueUnavailableError = {
        code: 'QUEUE_UNAVAILABLE',
        retryable: true,
      };
      res.status(HttpStatus.SERVICE_UNAVAILABLE).json(errorBody);
    }
  }
}
