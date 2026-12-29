import crypto from 'node:crypto';
import {
  buildItemIdentityHash,
  type RadarCollectibleSource,
  type RadarCollectedItem,
  type RadarCollectionRun,
  type RadarFailureClassification,
} from '../domain/radar-collection.entity.js';
import type {
  CompleteCollectionRunInput,
  CompleteCollectionRunResult,
  CreateCollectionRunInput,
  FailCollectionRunInput,
  ListCollectedItemsFilter,
  ListCollectionRunsFilter,
  RadarCollectionRepository,
} from '../application/radar-collection.port.js';

export class InMemoryRadarCollectionRepository implements RadarCollectionRepository {
  readonly sources = new Map<string, RadarCollectibleSource>();
  readonly runs = new Map<string, RadarCollectionRun>();
  readonly items = new Map<string, RadarCollectedItem>();

  async listCollectibleSourcesWithState(): Promise<RadarCollectibleSource[]> {
    return Array.from(this.sources.values()).filter(
      (s) =>
        s.status === 'APPROVED' &&
        !s.isDemo &&
        s.rights.allowCollect === 'ALLOWED' &&
        s.rights.allowStore === 'ALLOWED',
    );
  }

  async findSourceWithStateById(sourceId: string): Promise<RadarCollectibleSource | null> {
    return this.sources.get(sourceId) ?? null;
  }

  async countRunsSince(sourceId: string, since: Date): Promise<number> {
    return Array.from(this.runs.values()).filter(
      (r) => r.sourceId === sourceId && new Date(r.queuedAt).getTime() >= since.getTime(),
    ).length;
  }

  async hasActiveRun(sourceId: string): Promise<boolean> {
    return Array.from(this.runs.values()).some(
      (r) => r.sourceId === sourceId && (r.status === 'QUEUED' || r.status === 'RUNNING'),
    );
  }

  async createRunIfIdle(input: CreateCollectionRunInput): Promise<RadarCollectionRun | null> {
    if (await this.hasActiveRun(input.sourceId)) {
      return null;
    }
    const nowIso = new Date().toISOString();
    const run: RadarCollectionRun = {
      id: input.id,
      sourceId: input.sourceId,
      endpointUrl: input.endpointUrl,
      trigger: input.trigger,
      status: 'QUEUED',
      failureClass: 'NONE',
      attempt: input.attempt,
      maxAttempts: input.maxAttempts,
      requestedByUserId: input.requestedByUserId,
      requestId: input.requestId,
      etagUsed: input.etagUsed,
      lastModifiedUsed: input.lastModifiedUsed,
      responseEtag: null,
      responseLastModified: null,
      itemsFound: 0,
      itemsCreated: 0,
      itemsUpdated: 0,
      itemsRejected: 0,
      errorCode: null,
      errorMessage: null,
      nextRetryAt: null,
      queuedAt: nowIso,
      startedAt: null,
      finishedAt: null,
    };
    this.runs.set(run.id, run);
    return run;
  }

  async findRunById(runId: string): Promise<RadarCollectionRun | null> {
    return this.runs.get(runId) ?? null;
  }

  async claimQueuedRun(runId: string, startedAt: Date): Promise<RadarCollectionRun | null> {
    const run = this.runs.get(runId);
    if (!run || run.status !== 'QUEUED') {
      return null;
    }
    const updated: RadarCollectionRun = {
      ...run,
      status: 'RUNNING',
      startedAt: startedAt.toISOString(),
    };
    this.runs.set(runId, updated);
    return updated;
  }

  async markRunSkipped(
    runId: string,
    failureClass: RadarFailureClassification,
    reason: string,
    finishedAt: Date,
  ): Promise<RadarCollectionRun> {
    const run = this.runs.get(runId);
    if (!run) {
      throw new Error(`Run ${runId} not found`);
    }
    const updated: RadarCollectionRun = {
      ...run,
      status: 'SKIPPED',
      failureClass,
      errorCode: failureClass,
      errorMessage: reason,
      finishedAt: finishedAt.toISOString(),
    };
    this.runs.set(runId, updated);
    return updated;
  }

  async completeRun(input: CompleteCollectionRunInput): Promise<CompleteCollectionRunResult> {
    const run = this.runs.get(input.runId);
    if (!run) {
      throw new Error(`Run ${input.runId} not found`);
    }

    let itemsCreated = 0;
    let itemsUpdated = 0;
    const finishedIso = input.finishedAt.toISOString();

    for (const item of input.items) {
      const existing = Array.from(this.items.values()).find(
        (entry) =>
          entry.sourceId === input.sourceId &&
          (entry.externalId === item.externalId || entry.canonicalUrl === item.url),
      );
      if (existing) {
        this.items.set(existing.id, {
          ...existing,
          lastRunId: input.runId,
          title: item.title,
          publishedAtSource: item.publishedAt,
          lastSeenAt: finishedIso,
          isPublished: false,
        });
        itemsUpdated += 1;
      } else {
        const created: RadarCollectedItem = {
          id: crypto.randomUUID(),
          sourceId: input.sourceId,
          firstRunId: input.runId,
          lastRunId: input.runId,
          externalId: item.externalId,
          canonicalUrl: item.url,
          identityHash: buildItemIdentityHash(input.sourceId, item.externalId),
          title: item.title,
          publishedAtSource: item.publishedAt,
          status: 'COLLECTED',
          isPublished: false,
          rawMetadataJson: {
            externalId: item.externalId,
            canonicalUrl: item.url,
            publishedAt: item.publishedAt,
          },
          firstCollectedAt: finishedIso,
          lastSeenAt: finishedIso,
        };
        this.items.set(created.id, created);
        itemsCreated += 1;
      }
    }

    const updatedRun: RadarCollectionRun = {
      ...run,
      status: input.status,
      failureClass: 'NONE',
      responseEtag: input.responseEtag,
      responseLastModified: input.responseLastModified,
      itemsFound: input.items.length,
      itemsCreated,
      itemsUpdated,
      itemsRejected: input.itemsRejected,
      finishedAt: finishedIso,
    };
    this.runs.set(run.id, updatedRun);

    const source = this.sources.get(input.sourceId);
    if (source) {
      this.sources.set(source.id, {
        ...source,
        collectionState: {
          ...source.collectionState,
          lastCollectedAt: finishedIso,
          nextCollectAt: input.nextCollectAt.toISOString(),
          consecutiveFailures: 0,
          backoffUntil: null,
          lastEtag: input.responseEtag ?? source.collectionState.lastEtag,
          lastLastModified: input.responseLastModified ?? source.collectionState.lastLastModified,
          lastErrorCode: null,
          lastErrorAt: null,
        },
      });
    }

    return { run: updatedRun, itemsCreated, itemsUpdated };
  }

  async failRun(input: FailCollectionRunInput): Promise<RadarCollectionRun> {
    const run = this.runs.get(input.runId);
    if (!run) {
      throw new Error(`Run ${input.runId} not found`);
    }
    const finishedIso = input.finishedAt.toISOString();
    const updatedRun: RadarCollectionRun = {
      ...run,
      status: 'FAILED',
      failureClass: input.failureClass,
      errorCode: input.errorCode,
      errorMessage: input.errorMessage,
      nextRetryAt: input.nextRetryAt ? input.nextRetryAt.toISOString() : null,
      finishedAt: finishedIso,
    };
    this.runs.set(run.id, updatedRun);

    const source = this.sources.get(input.sourceId);
    if (source) {
      this.sources.set(source.id, {
        ...source,
        collectionState: {
          ...source.collectionState,
          consecutiveFailures: input.consecutiveFailures,
          backoffUntil: input.backoffUntil ? input.backoffUntil.toISOString() : null,
          lastErrorCode: input.errorCode,
          lastErrorAt: finishedIso,
        },
      });
    }

    return updatedRun;
  }

  async listRuns(filter: ListCollectionRunsFilter): Promise<RadarCollectionRun[]> {
    return Array.from(this.runs.values())
      .filter(
        (r) =>
          (!filter.sourceId || r.sourceId === filter.sourceId) &&
          (!filter.status || r.status === filter.status),
      )
      .slice(0, filter.limit ?? 50);
  }

  async listCollectedItems(filter: ListCollectedItemsFilter): Promise<RadarCollectedItem[]> {
    return Array.from(this.items.values())
      .filter(
        (i) =>
          (!filter.sourceId || i.sourceId === filter.sourceId) &&
          (!filter.status || i.status === filter.status),
      )
      .slice(0, filter.limit ?? 50);
  }
}
