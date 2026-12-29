import { timingSafeEqual } from 'node:crypto';
import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  Inject,
  Param,
  Post,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiDomainError } from '../../../common/api-error.js';
import { RadarCollectionUseCases } from '../application/radar-collection.use-cases.js';

export const RADAR_WORKER_SECRET_TOKEN = Symbol('RADAR_WORKER_SECRET_TOKEN');

const completeRunBodySchema = z.object({
  status: z.enum(['changed', 'unchanged']),
  etag: z.string().max(1024).nullable().optional(),
  lastModified: z.string().max(1024).nullable().optional(),
  rejected: z.number().int().min(0).max(1000).optional(),
  items: z
    .array(
      z.object({
        externalId: z.string().min(1).max(2048),
        title: z.string().min(1).max(500),
        url: z.string().min(1).max(4096),
        publishedAt: z.string().nullable().optional(),
      }),
    )
    .max(100)
    .optional(),
});

const failRunBodySchema = z.object({
  errorCode: z.string().min(1).max(100),
  errorMessage: z.string().min(1).max(1000),
  transient: z.boolean().optional(),
  retryAfter: z.string().max(128).nullable().optional(),
});

@Controller('internal/v1/radar')
@ApiExcludeController()
export class InternalRadarController {
  constructor(
    @Inject(RADAR_WORKER_SECRET_TOKEN) private readonly secret: string,
    @Inject(RadarCollectionUseCases) private readonly useCases: RadarCollectionUseCases,
  ) {}

  private assertWorkerSecret(supplied?: string): void {
    const expected = Buffer.from(this.secret);
    const actual = Buffer.from(supplied ?? '');
    if (
      expected.length < 32 ||
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      throw new ForbiddenException();
    }
  }

  @Post('schedule-due')
  async scheduleDue(@Headers('x-orbyze-worker-secret') supplied?: string) {
    this.assertWorkerSecret(supplied);
    return this.useCases.scheduleDueSources();
  }

  @Post('runs/:runId/claim')
  async claimRun(
    @Param('runId') runId: string,
    @Headers('x-orbyze-worker-secret') supplied?: string,
  ) {
    this.assertWorkerSecret(supplied);
    return this.useCases.claimRunForExecution(runId);
  }

  @Post('runs/:runId/complete')
  async completeRun(
    @Param('runId') runId: string,
    @Body() rawBody: unknown,
    @Headers('x-orbyze-worker-secret') supplied?: string,
  ) {
    this.assertWorkerSecret(supplied);
    const parsed = completeRunBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: 'Payload inválido ao concluir execução de coleta.',
        statusCode: 400,
      });
    }
    return this.useCases.completeRun(runId, {
      status: parsed.data.status,
      etag: parsed.data.etag ?? null,
      lastModified: parsed.data.lastModified ?? null,
      rejected: parsed.data.rejected ?? 0,
      items: (parsed.data.items ?? []).map((item) => ({
        externalId: item.externalId,
        title: item.title,
        url: item.url,
        publishedAt: item.publishedAt ?? null,
      })),
    });
  }

  @Post('runs/:runId/fail')
  async failRun(
    @Param('runId') runId: string,
    @Body() rawBody: unknown,
    @Headers('x-orbyze-worker-secret') supplied?: string,
  ) {
    this.assertWorkerSecret(supplied);
    const parsed = failRunBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: 'Payload inválido ao registrar falha de coleta.',
        statusCode: 400,
      });
    }
    return this.useCases.failRun(runId, parsed.data);
  }
}
