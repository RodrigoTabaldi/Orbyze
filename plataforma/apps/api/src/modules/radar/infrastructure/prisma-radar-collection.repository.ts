import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  RadarCollectionRunStatus as PrismaRunStatus,
  RadarCollectionTrigger as PrismaTrigger,
  RadarFailureClassification as PrismaFailureClass,
  type Prisma,
  type RadarCollectedItem as PrismaCollectedItemRow,
  type RadarCollectionRun as PrismaCollectionRunRow,
  type RadarSource as PrismaRadarSourceRow,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service.js';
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

function mapSourceWithState(row: PrismaRadarSourceRow): RadarCollectibleSource {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    organization: row.organization,
    category: row.category,
    language: row.language,
    topics: [...row.topics],
    approvedDomains: [...row.approvedDomains],
    approvedEndpoints: [...row.approvedEndpoints],
    sourceType: row.sourceType,
    independence: row.independence,
    fetchFormat: row.fetchFormat,
    fetchIntervalMinutes: row.fetchIntervalMinutes,
    maxItemsPerRun: row.maxItemsPerRun,
    maxRequestsPerHour: row.maxRequestsPerHour,
    status: row.status,
    isDemo: row.isDemo,
    ownerUserId: row.ownerUserId,
    rightsReviewedAt: row.rightsReviewedAt ? row.rightsReviewedAt.toISOString() : null,
    rightsReviewedById: row.rightsReviewedById,
    rightsVerificationRef: row.rightsVerificationRef,
    rightsNotes: row.rightsNotes,
    rights: {
      allowCollect: row.allowCollect,
      allowStore: row.allowStore,
      allowSendToAi: row.allowSendToAi,
      allowSummarize: row.allowSummarize,
      allowTranslate: row.allowTranslate,
      allowExcerptDisplay: row.allowExcerptDisplay,
      allowImageUse: row.allowImageUse,
    },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    collectionState: {
      lastCollectedAt: row.lastCollectedAt ? row.lastCollectedAt.toISOString() : null,
      nextCollectAt: row.nextCollectAt ? row.nextCollectAt.toISOString() : null,
      consecutiveFailures: row.consecutiveFailures,
      backoffUntil: row.backoffUntil ? row.backoffUntil.toISOString() : null,
      lastEtag: row.lastEtag,
      lastLastModified: row.lastLastModified,
      lastErrorCode: row.lastErrorCode,
      lastErrorAt: row.lastErrorAt ? row.lastErrorAt.toISOString() : null,
    },
  };
}

function mapRun(row: PrismaCollectionRunRow): RadarCollectionRun {
  return {
    id: row.id,
    sourceId: row.sourceId,
    endpointUrl: row.endpointUrl,
    trigger: row.trigger,
    status: row.status,
    failureClass: row.failureClass,
    attempt: row.attempt,
    maxAttempts: row.maxAttempts,
    requestedByUserId: row.requestedByUserId,
    requestId: row.requestId,
    etagUsed: row.etagUsed,
    lastModifiedUsed: row.lastModifiedUsed,
    responseEtag: row.responseEtag,
    responseLastModified: row.responseLastModified,
    itemsFound: row.itemsFound,
    itemsCreated: row.itemsCreated,
    itemsUpdated: row.itemsUpdated,
    itemsRejected: row.itemsRejected,
    errorCode: row.errorCode,
    errorMessage: row.errorMessage,
    nextRetryAt: row.nextRetryAt ? row.nextRetryAt.toISOString() : null,
    queuedAt: row.queuedAt.toISOString(),
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
  };
}

function mapCollectedItem(row: PrismaCollectedItemRow): RadarCollectedItem {
  return {
    id: row.id,
    sourceId: row.sourceId,
    firstRunId: row.firstRunId,
    lastRunId: row.lastRunId,
    externalId: row.externalId,
    canonicalUrl: row.canonicalUrl,
    identityHash: row.identityHash,
    title: row.title,
    publishedAtSource: row.publishedAtSource ? row.publishedAtSource.toISOString() : null,
    status: row.status,
    isPublished: row.isPublished,
    rawMetadataJson:
      row.rawMetadataJson &&
      typeof row.rawMetadataJson === 'object' &&
      !Array.isArray(row.rawMetadataJson)
        ? (row.rawMetadataJson as Record<string, unknown>)
        : {},
    firstCollectedAt: row.firstCollectedAt.toISOString(),
    lastSeenAt: row.lastSeenAt.toISOString(),
  };
}

@Injectable()
export class PrismaRadarCollectionRepository implements RadarCollectionRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listCollectibleSourcesWithState(): Promise<RadarCollectibleSource[]> {
    const rows = await this.prisma.radarSource.findMany({
      where: {
        status: 'APPROVED',
        isDemo: false,
        allowCollect: 'ALLOWED',
        allowStore: 'ALLOWED',
      },
      orderBy: [{ nextCollectAt: 'asc' }, { updatedAt: 'asc' }],
    });
    return rows.map(mapSourceWithState);
  }

  async findSourceWithStateById(sourceId: string): Promise<RadarCollectibleSource | null> {
    const row = await this.prisma.radarSource.findUnique({ where: { id: sourceId } });
    return row ? mapSourceWithState(row) : null;
  }

  async countRunsSince(sourceId: string, since: Date): Promise<number> {
    return this.prisma.radarCollectionRun.count({
      where: {
        sourceId,
        queuedAt: { gte: since },
      },
    });
  }

  async hasActiveRun(sourceId: string): Promise<boolean> {
    const count = await this.prisma.radarCollectionRun.count({
      where: {
        sourceId,
        status: { in: [PrismaRunStatus.QUEUED, PrismaRunStatus.RUNNING] },
      },
    });
    return count > 0;
  }

  async createRunIfIdle(input: CreateCollectionRunInput): Promise<RadarCollectionRun | null> {
    return this.prisma.$transaction(async (tx) => {
      // Lock lógico na linha da fonte para serializar agendamentos e coletas manuais concorrentes.
      await tx.$queryRaw`SELECT id FROM radar_sources WHERE id = ${input.sourceId} FOR UPDATE`;
      const activeCount = await tx.radarCollectionRun.count({
        where: {
          sourceId: input.sourceId,
          status: { in: [PrismaRunStatus.QUEUED, PrismaRunStatus.RUNNING] },
        },
      });
      if (activeCount > 0) {
        return null;
      }
      const created = await tx.radarCollectionRun.create({
        data: {
          id: input.id,
          sourceId: input.sourceId,
          endpointUrl: input.endpointUrl,
          trigger: input.trigger as PrismaTrigger,
          status: PrismaRunStatus.QUEUED,
          attempt: input.attempt,
          maxAttempts: input.maxAttempts,
          requestedByUserId: input.requestedByUserId,
          requestId: input.requestId,
          etagUsed: input.etagUsed,
          lastModifiedUsed: input.lastModifiedUsed,
        },
      });
      return mapRun(created);
    });
  }

  async findRunById(runId: string): Promise<RadarCollectionRun | null> {
    const row = await this.prisma.radarCollectionRun.findUnique({ where: { id: runId } });
    return row ? mapRun(row) : null;
  }

  async claimQueuedRun(runId: string, startedAt: Date): Promise<RadarCollectionRun | null> {
    const updated = await this.prisma.radarCollectionRun.updateMany({
      where: { id: runId, status: PrismaRunStatus.QUEUED },
      data: { status: PrismaRunStatus.RUNNING, startedAt },
    });
    if (updated.count === 0) {
      return null;
    }
    const row = await this.prisma.radarCollectionRun.findUnique({ where: { id: runId } });
    return row ? mapRun(row) : null;
  }

  async markRunSkipped(
    runId: string,
    failureClass: RadarFailureClassification,
    reason: string,
    finishedAt: Date,
  ): Promise<RadarCollectionRun> {
    const row = await this.prisma.radarCollectionRun.update({
      where: { id: runId },
      data: {
        status: PrismaRunStatus.SKIPPED,
        failureClass: failureClass as PrismaFailureClass,
        errorCode: failureClass,
        errorMessage: reason,
        finishedAt,
      },
    });
    return mapRun(row);
  }

  async completeRun(input: CompleteCollectionRunInput): Promise<CompleteCollectionRunResult> {
    return this.prisma.$transaction(async (tx) => {
      let itemsCreated = 0;
      let itemsUpdated = 0;

      for (const item of input.items) {
        const publishedAtSource = item.publishedAt ? new Date(item.publishedAt) : null;
        const identityHash = buildItemIdentityHash(input.sourceId, item.externalId);
        const existing = await tx.radarCollectedItem.findFirst({
          where: {
            sourceId: input.sourceId,
            OR: [{ externalId: item.externalId }, { canonicalUrl: item.url }],
          },
        });

        const metadata: Prisma.InputJsonValue = {
          externalId: item.externalId,
          canonicalUrl: item.url,
          publishedAt: item.publishedAt,
          ...(item.summary ? { summary: item.summary } : {}),
          ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
        };

        if (existing) {
          await tx.radarCollectedItem.update({
            where: { id: existing.id },
            data: {
              lastRunId: input.runId,
              title: item.title,
              publishedAtSource,
              lastSeenAt: input.finishedAt,
              rawMetadataJson: metadata,
              // Nunca publicar automaticamente durante a coleta.
              isPublished: false,
            },
          });
          itemsUpdated += 1;
        } else {
          await tx.radarCollectedItem.create({
            data: {
              id: crypto.randomUUID(),
              sourceId: input.sourceId,
              firstRunId: input.runId,
              lastRunId: input.runId,
              externalId: item.externalId,
              canonicalUrl: item.url,
              identityHash,
              title: item.title,
              publishedAtSource,
              status: 'COLLECTED',
              isPublished: false,
              rawMetadataJson: metadata,
              firstCollectedAt: input.finishedAt,
              lastSeenAt: input.finishedAt,
            },
          });
          itemsCreated += 1;
        }
      }

      const run = await tx.radarCollectionRun.update({
        where: { id: input.runId },
        data: {
          status: input.status as PrismaRunStatus,
          failureClass: PrismaFailureClass.NONE,
          responseEtag: input.responseEtag,
          responseLastModified: input.responseLastModified,
          itemsFound: input.items.length,
          itemsCreated,
          itemsUpdated,
          itemsRejected: input.itemsRejected,
          errorCode: null,
          errorMessage: null,
          nextRetryAt: null,
          finishedAt: input.finishedAt,
        },
      });

      await tx.radarSource.update({
        where: { id: input.sourceId },
        data: {
          lastCollectedAt: input.finishedAt,
          nextCollectAt: input.nextCollectAt,
          consecutiveFailures: 0,
          backoffUntil: null,
          lastEtag: input.responseEtag ?? undefined,
          lastLastModified: input.responseLastModified ?? undefined,
          lastErrorCode: null,
          lastErrorAt: null,
        },
      });

      return {
        run: mapRun(run),
        itemsCreated,
        itemsUpdated,
      };
    });
  }

  async failRun(input: FailCollectionRunInput): Promise<RadarCollectionRun> {
    return this.prisma.$transaction(async (tx) => {
      const run = await tx.radarCollectionRun.update({
        where: { id: input.runId },
        data: {
          status: PrismaRunStatus.FAILED,
          failureClass: input.failureClass as PrismaFailureClass,
          errorCode: input.errorCode,
          errorMessage: input.errorMessage,
          nextRetryAt: input.nextRetryAt,
          finishedAt: input.finishedAt,
        },
      });

      await tx.radarSource.update({
        where: { id: input.sourceId },
        data: {
          consecutiveFailures: input.consecutiveFailures,
          backoffUntil: input.backoffUntil,
          lastErrorCode: input.errorCode,
          lastErrorAt: input.finishedAt,
        },
      });

      return mapRun(run);
    });
  }

  async listRuns(filter: ListCollectionRunsFilter): Promise<RadarCollectionRun[]> {
    const rows = await this.prisma.radarCollectionRun.findMany({
      where: {
        ...(filter.sourceId ? { sourceId: filter.sourceId } : {}),
        ...(filter.status ? { status: filter.status as PrismaRunStatus } : {}),
      },
      orderBy: [{ queuedAt: 'desc' }],
      take: filter.limit ?? 50,
    });
    return rows.map(mapRun);
  }

  async listCollectedItems(filter: ListCollectedItemsFilter): Promise<RadarCollectedItem[]> {
    const rows = await this.prisma.radarCollectedItem.findMany({
      where: {
        ...(filter.sourceId ? { sourceId: filter.sourceId } : {}),
        ...(filter.status ? { status: filter.status } : {}),
      },
      orderBy: [{ lastSeenAt: 'desc' }, { createdAt: 'desc' }],
      take: filter.limit ?? 50,
    });
    return rows.map(mapCollectedItem);
  }
}
