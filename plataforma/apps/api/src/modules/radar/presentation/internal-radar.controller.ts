import { timingSafeEqual } from 'node:crypto';
import { Body, Controller, ForbiddenException, Headers, Inject, Param, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiDomainError } from '../../../common/api-error.js';
import { RadarCollectionUseCases } from '../application/radar-collection.use-cases.js';
import { RadarEditorialReviewUseCases } from '../application/radar-editorial-review.use-cases.js';
import { RadarTriageUseCases } from '../application/radar-triage.use-cases.js';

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
        summary: z.string().max(2000).nullable().optional(),
        imageUrl: z.string().max(4096).nullable().optional(),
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
    @Inject(RadarTriageUseCases) private readonly triageUseCases: RadarTriageUseCases,
    @Inject(RadarEditorialReviewUseCases)
    private readonly reviewUseCases: RadarEditorialReviewUseCases,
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
        summary: item.summary ?? null,
        imageUrl: item.imageUrl ?? null,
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

  @Post('auto-publish')
  async autoPublish(
    @Body() rawBody: unknown,
    @Headers('x-orbyze-worker-secret') supplied?: string,
  ) {
    this.assertWorkerSecret(supplied);
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : {};
    const sourceId =
      typeof obj.sourceId === 'string' && obj.sourceId.trim() ? obj.sourceId.trim() : undefined;
    const triaged = await this.triageUseCases.triageCollectedItems({
      sourceId,
      onlyUntriaged: true,
      enableAi: false,
      limit: 100,
    });
    const autoPublished = await this.reviewUseCases.autoPublishReadyItems({
      sourceId,
      limit: 50,
    });
    return { triaged, autoPublished };
  }
}
