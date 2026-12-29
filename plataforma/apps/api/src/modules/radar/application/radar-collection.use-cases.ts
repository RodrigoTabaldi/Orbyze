import crypto from 'node:crypto';
import { ApiDomainError } from '../../../common/api-error.js';
import { canSourceEnterCollection } from '../domain/radar-source.entity.js';
import {
  classifyCollectionFailure,
  computeBackoffDelayMs,
  isSourceDueForCollection,
  isTransientFailureClass,
  type RadarCollectedItem,
  type RadarCollectedItemStatus,
  type RadarCollectionRun,
  type RadarCollectionRunStatus,
} from '../domain/radar-collection.entity.js';
import { validateApprovedEndpointUrl } from '../domain/radar-source-validation.js';
import type {
  NormalizedFeedItemInput,
  RadarCollectionRepository,
  RadarQueueProducer,
} from './radar-collection.port.js';

export interface ScheduleDueResult {
  readonly evaluated: number;
  readonly scheduled: ReadonlyArray<{
    readonly sourceId: string;
    readonly runId: string;
    readonly endpointUrl: string;
  }>;
  readonly skipped: number;
}

export interface ClaimRunResult {
  readonly shouldFetch: boolean;
  readonly reason: string | null;
  readonly sourceId: string;
  readonly runId: string;
  readonly endpointUrl: string | null;
  readonly etag: string | null;
  readonly lastModified: string | null;
  readonly maxItemsPerRun: number;
}

export interface CompleteRunPayload {
  readonly status: 'changed' | 'unchanged';
  readonly etag?: string | null;
  readonly lastModified?: string | null;
  readonly items?: readonly NormalizedFeedItemInput[];
  readonly rejected?: number;
}

export interface FailRunPayload {
  readonly errorCode: string;
  readonly errorMessage: string;
  readonly transient?: boolean;
  readonly retryAfter?: string | null;
}

export class RadarCollectionUseCases {
  constructor(
    private readonly repository: RadarCollectionRepository,
    private readonly queueProducer: RadarQueueProducer,
  ) {}

  async scheduleDueSources(now: Date = new Date()): Promise<ScheduleDueResult> {
    const sources = await this.repository.listCollectibleSourcesWithState();
    const oneHourAgo = new Date(now.getTime() - 60 * 60_000);
    const scheduled: Array<{ sourceId: string; runId: string; endpointUrl: string }> = [];
    let skipped = 0;

    for (const source of sources) {
      const [recentRuns, activeRun] = await Promise.all([
        this.repository.countRunsSince(source.id, oneHourAgo),
        this.repository.hasActiveRun(source.id),
      ]);

      if (
        !isSourceDueForCollection({
          source,
          now,
          recentRunsInLastHour: recentRuns,
          hasActiveRun: activeRun,
        })
      ) {
        skipped += 1;
        continue;
      }

      const endpointUrl = source.approvedEndpoints[0];
      if (!endpointUrl) {
        skipped += 1;
        continue;
      }

      const run = await this.repository.createRunIfIdle({
        id: crypto.randomUUID(),
        sourceId: source.id,
        endpointUrl,
        trigger: 'SCHEDULED',
        attempt: 1,
        maxAttempts: 3,
        requestedByUserId: null,
        requestId: null,
        etagUsed: source.collectionState.lastEtag,
        lastModifiedUsed: source.collectionState.lastLastModified,
      });

      if (!run) {
        skipped += 1;
        continue;
      }

      await this.queueProducer.enqueueCollectJob({
        sourceId: source.id,
        runId: run.id,
      });
      scheduled.push({ sourceId: source.id, runId: run.id, endpointUrl: run.endpointUrl });
    }

    return {
      evaluated: sources.length,
      scheduled,
      skipped,
    };
  }

  async triggerManualCollection(
    sourceId: string,
    actor: { readonly userId: string; readonly requestId?: string | null },
    now: Date = new Date(),
  ): Promise<RadarCollectionRun> {
    const source = await this.repository.findSourceWithStateById(sourceId);
    if (!source) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_NOT_FOUND',
        message: 'Fonte do Radar não encontrada.',
        statusCode: 404,
      });
    }

    if (!canSourceEnterCollection(source)) {
      throw new ApiDomainError({
        code: 'SOURCE_NOT_COLLECTIBLE',
        message:
          'Apenas fontes aprovadas, não-demonstrativas e com direitos de coleta/armazenamento podem ser coletadas.',
        statusCode: 409,
      });
    }

    const oneHourAgo = new Date(now.getTime() - 60 * 60_000);
    const recentRuns = await this.repository.countRunsSince(source.id, oneHourAgo);
    if (recentRuns >= source.maxRequestsPerHour) {
      throw new ApiDomainError({
        code: 'SOURCE_RATE_LIMIT_REACHED',
        message: `Limite de ${source.maxRequestsPerHour} requisições por hora atingido para esta fonte.`,
        statusCode: 429,
      });
    }

    const endpointUrl = source.approvedEndpoints[0];
    if (!endpointUrl) {
      throw new ApiDomainError({
        code: 'CONFIG_INVALID',
        message: 'Fonte não possui endpoint aprovado.',
        statusCode: 400,
      });
    }

    const run = await this.repository.createRunIfIdle({
      id: crypto.randomUUID(),
      sourceId: source.id,
      endpointUrl,
      trigger: 'MANUAL',
      attempt: 1,
      maxAttempts: 3,
      requestedByUserId: actor.userId,
      requestId: actor.requestId ?? null,
      etagUsed: source.collectionState.lastEtag,
      lastModifiedUsed: source.collectionState.lastLastModified,
    });

    if (!run) {
      throw new ApiDomainError({
        code: 'COLLECTION_ALREADY_IN_PROGRESS',
        message: 'Já existe uma coleta em fila ou em execução para esta fonte.',
        statusCode: 409,
      });
    }

    await this.queueProducer.enqueueCollectJob({
      sourceId: source.id,
      runId: run.id,
    });

    return run;
  }

  async reprocessRun(
    runId: string,
    actor: { readonly userId: string; readonly requestId?: string | null },
    now: Date = new Date(),
  ): Promise<RadarCollectionRun> {
    const previousRun = await this.repository.findRunById(runId);
    if (!previousRun) {
      throw new ApiDomainError({
        code: 'RADAR_RUN_NOT_FOUND',
        message: 'Execução de coleta não encontrada.',
        statusCode: 404,
      });
    }

    if (previousRun.status !== 'FAILED' && previousRun.status !== 'SKIPPED') {
      throw new ApiDomainError({
        code: 'RUN_NOT_REPROCESSABLE',
        message: 'Apenas execuções com falha ou ignoradas podem ser reprocessadas.',
        statusCode: 409,
      });
    }

    const source = await this.repository.findSourceWithStateById(previousRun.sourceId);
    if (!source || !canSourceEnterCollection(source)) {
      throw new ApiDomainError({
        code: 'SOURCE_NOT_COLLECTIBLE',
        message: 'A fonte não está apta para reprocessamento no momento.',
        statusCode: 409,
      });
    }

    const oneHourAgo = new Date(now.getTime() - 60 * 60_000);
    const recentRuns = await this.repository.countRunsSince(source.id, oneHourAgo);
    if (recentRuns >= source.maxRequestsPerHour) {
      throw new ApiDomainError({
        code: 'SOURCE_RATE_LIMIT_REACHED',
        message: `Limite de ${source.maxRequestsPerHour} requisições por hora atingido para esta fonte.`,
        statusCode: 429,
      });
    }

    const endpointUrl = source.approvedEndpoints[0] ?? previousRun.endpointUrl;
    const nextRun = await this.repository.createRunIfIdle({
      id: crypto.randomUUID(),
      sourceId: source.id,
      endpointUrl,
      trigger: 'RETRY',
      attempt: previousRun.attempt + 1,
      maxAttempts: previousRun.maxAttempts,
      requestedByUserId: actor.userId,
      requestId: actor.requestId ?? null,
      etagUsed: source.collectionState.lastEtag,
      lastModifiedUsed: source.collectionState.lastLastModified,
    });

    if (!nextRun) {
      throw new ApiDomainError({
        code: 'COLLECTION_ALREADY_IN_PROGRESS',
        message: 'Já existe uma coleta em fila ou em execução para esta fonte.',
        statusCode: 409,
      });
    }

    await this.queueProducer.enqueueCollectJob({
      sourceId: source.id,
      runId: nextRun.id,
    });

    return nextRun;
  }

  async claimRunForExecution(runId: string, now: Date = new Date()): Promise<ClaimRunResult> {
    const existingRun = await this.repository.findRunById(runId);
    if (!existingRun) {
      throw new ApiDomainError({
        code: 'RADAR_RUN_NOT_FOUND',
        message: 'Execução de coleta não encontrada.',
        statusCode: 404,
      });
    }

    if (existingRun.status !== 'QUEUED') {
      return {
        shouldFetch: false,
        reason: `RUN_ALREADY_${existingRun.status}`,
        sourceId: existingRun.sourceId,
        runId: existingRun.id,
        endpointUrl: null,
        etag: null,
        lastModified: null,
        maxItemsPerRun: 0,
      };
    }

    const source = await this.repository.findSourceWithStateById(existingRun.sourceId);
    if (!source || !canSourceEnterCollection(source)) {
      await this.repository.markRunSkipped(
        existingRun.id,
        'SOURCE_PAUSED',
        'Fonte pausada, não aprovada ou sem permissão de coleta/armazenamento.',
        now,
      );
      return {
        shouldFetch: false,
        reason: 'SOURCE_PAUSED',
        sourceId: existingRun.sourceId,
        runId: existingRun.id,
        endpointUrl: null,
        etag: null,
        lastModified: null,
        maxItemsPerRun: 0,
      };
    }

    const endpointCheck = validateApprovedEndpointUrl(
      existingRun.endpointUrl,
      source.approvedDomains,
    );
    if (!endpointCheck.url) {
      await this.repository.markRunSkipped(
        existingRun.id,
        'CONFIG_INVALID',
        endpointCheck.error ?? 'Endpoint não pertence aos domínios aprovados.',
        now,
      );
      return {
        shouldFetch: false,
        reason: 'CONFIG_INVALID',
        sourceId: existingRun.sourceId,
        runId: existingRun.id,
        endpointUrl: null,
        etag: null,
        lastModified: null,
        maxItemsPerRun: 0,
      };
    }

    const claimed = await this.repository.claimQueuedRun(existingRun.id, now);
    if (!claimed) {
      return {
        shouldFetch: false,
        reason: 'RUN_CLAIM_CONFLICT',
        sourceId: existingRun.sourceId,
        runId: existingRun.id,
        endpointUrl: null,
        etag: null,
        lastModified: null,
        maxItemsPerRun: 0,
      };
    }

    return {
      shouldFetch: true,
      reason: null,
      sourceId: source.id,
      runId: claimed.id,
      endpointUrl: endpointCheck.url,
      etag: claimed.etagUsed,
      lastModified: claimed.lastModifiedUsed,
      maxItemsPerRun: source.maxItemsPerRun,
    };
  }

  async completeRun(
    runId: string,
    payload: CompleteRunPayload,
    now: Date = new Date(),
  ): Promise<{
    readonly run: RadarCollectionRun;
    readonly itemsCreated: number;
    readonly itemsUpdated: number;
  }> {
    const run = await this.repository.findRunById(runId);
    if (!run) {
      throw new ApiDomainError({
        code: 'RADAR_RUN_NOT_FOUND',
        message: 'Execução de coleta não encontrada.',
        statusCode: 404,
      });
    }

    const source = await this.repository.findSourceWithStateById(run.sourceId);
    if (!source) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_NOT_FOUND',
        message: 'Fonte do Radar não encontrada.',
        statusCode: 404,
      });
    }

    const boundedItems = (payload.items ?? []).slice(0, source.maxItemsPerRun);
    const nextCollectAt = new Date(now.getTime() + source.fetchIntervalMinutes * 60_000);

    return this.repository.completeRun({
      runId: run.id,
      sourceId: source.id,
      status: payload.status === 'unchanged' ? 'UNCHANGED' : 'SUCCEEDED',
      responseEtag: payload.etag ?? null,
      responseLastModified: payload.lastModified ?? null,
      items: boundedItems,
      itemsRejected: Math.max(0, payload.rejected ?? 0),
      nextCollectAt,
      finishedAt: now,
    });
  }

  async failRun(
    runId: string,
    payload: FailRunPayload,
    now: Date = new Date(),
  ): Promise<RadarCollectionRun> {
    const run = await this.repository.findRunById(runId);
    if (!run) {
      throw new ApiDomainError({
        code: 'RADAR_RUN_NOT_FOUND',
        message: 'Execução de coleta não encontrada.',
        statusCode: 404,
      });
    }

    const source = await this.repository.findSourceWithStateById(run.sourceId);
    if (!source) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_NOT_FOUND',
        message: 'Fonte do Radar não encontrada.',
        statusCode: 404,
      });
    }

    const failureClass = classifyCollectionFailure(payload.errorCode, payload.transient);
    const consecutiveFailures = source.collectionState.consecutiveFailures + 1;
    const delayMs = computeBackoffDelayMs(consecutiveFailures, payload.retryAfter);
    const backoffUntil = new Date(now.getTime() + delayMs);
    const nextRetryAt = isTransientFailureClass(failureClass) ? backoffUntil : null;

    return this.repository.failRun({
      runId: run.id,
      sourceId: source.id,
      errorCode: payload.errorCode,
      errorMessage: payload.errorMessage.slice(0, 500),
      failureClass,
      nextRetryAt,
      backoffUntil,
      consecutiveFailures,
      finishedAt: now,
    });
  }

  async listRuns(rawQuery: Record<string, unknown> = {}): Promise<RadarCollectionRun[]> {
    const sourceId = typeof rawQuery.sourceId === 'string' ? rawQuery.sourceId.trim() : undefined;
    const status =
      typeof rawQuery.status === 'string'
        ? (rawQuery.status.trim() as RadarCollectionRunStatus)
        : undefined;
    const rawLimit = Number(rawQuery.limit);
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 50;
    return this.repository.listRuns({ sourceId, status, limit });
  }

  async listCollectedItems(rawQuery: Record<string, unknown> = {}): Promise<RadarCollectedItem[]> {
    const sourceId = typeof rawQuery.sourceId === 'string' ? rawQuery.sourceId.trim() : undefined;
    const status =
      typeof rawQuery.status === 'string'
        ? (rawQuery.status.trim() as RadarCollectedItemStatus)
        : undefined;
    const rawLimit = Number(rawQuery.limit);
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 50;
    return this.repository.listCollectedItems({ sourceId, status, limit });
  }
}
