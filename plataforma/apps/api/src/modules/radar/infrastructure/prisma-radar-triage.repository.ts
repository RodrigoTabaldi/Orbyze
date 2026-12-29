import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ApiDomainError } from '../../../common/api-error.js';
import { PrismaService } from '../../../database/prisma.service.js';
import type { RadarCollectedItem } from '../domain/radar-collection.entity.js';
import type { RadarSource } from '../domain/radar-source.entity.js';
import {
  DEFAULT_RADAR_SCORING_CONFIG,
  type RadarAiDraft,
  type RadarEventCluster,
  type RadarItemTriage,
  type RadarScoreBreakdown,
  type RadarScoringConfig,
  type RadarTriageAuditEvent,
  type RadarTriageDecision,
} from '../domain/radar-triage.entity.js';
import type {
  RadarClusterCandidate,
  RadarCollectedItemWithSource,
  RadarTriageRepository,
  RadarTriageWithContext,
  SaveTriageResultInput,
} from '../application/radar-triage.port.js';

@Injectable()
export class PrismaRadarTriageRepository implements RadarTriageRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private mapConfig(row: {
    id: string;
    version: string;
    isActive: boolean;
    relevanceWeight: number;
    impactWeight: number;
    recencyWeight: number;
    reportingQualityWeight: number;
    audienceInterestWeight: number;
    minScoreThreshold: number;
    recencyWindowHours: number;
    clusterWindowHours: number;
    clusterSimilarityThreshold: number;
    createdByUserId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): RadarScoringConfig {
    return {
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapCluster(row: {
    id: string;
    clusterKey: string;
    canonicalTitle: string;
    normalizedTitle: string;
    primaryTopic: string | null;
    leadItemId: string | null;
    itemCount: number;
    distinctSourceCount: number;
    highestScore: number;
    isManuallyAdjusted: boolean;
    firstSeenAt: Date;
    lastSeenAt: Date;
    createdAt: Date;
    updatedAt: Date;
  }): RadarEventCluster {
    return {
      ...row,
      firstSeenAt: row.firstSeenAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapTriage(row: {
    id: string;
    collectedItemId: string;
    clusterId: string;
    rulesVersion: string;
    normalizedTitle: string;
    normalizedUrl: string;
    titleTokens: string[];
    classifiedTopic: string;
    metadataSufficiency: RadarItemTriage['metadataSufficiency'];
    missingDataFlags: string[];
    isDuplicate: boolean;
    duplicateOfItemId: string | null;
    decision: RadarItemTriage['decision'];
    decisionReason: string | null;
    totalScore: number;
    relevanceScore: number;
    impactScore: number;
    recencyScore: number;
    reportingQualityScore: number;
    audienceInterestScore: number;
    scoreBreakdownJson: unknown;
    scoreRationale: string;
    tieBreakerKey: string;
    aiStatus: RadarItemTriage['aiStatus'];
    aiModelVersion: string | null;
    aiPromptVersion: string | null;
    aiEstimatedCostCents: number;
    aiDraftJson: unknown;
    aiLimitationReason: string | null;
    isManuallyOverridden: boolean;
    triagedAt: Date;
    updatedAt: Date;
  }): RadarItemTriage {
    return {
      ...row,
      scoreBreakdownJson: row.scoreBreakdownJson as RadarScoreBreakdown,
      aiDraftJson: (row.aiDraftJson as RadarAiDraft | null) ?? null,
      triagedAt: row.triagedAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapCollectedItem(row: {
    id: string;
    sourceId: string;
    firstRunId: string;
    lastRunId: string;
    externalId: string;
    canonicalUrl: string;
    identityHash: string;
    title: string;
    publishedAtSource: Date | null;
    status: RadarCollectedItem['status'];
    isPublished: boolean;
    rawMetadataJson: unknown;
    firstCollectedAt: Date;
    lastSeenAt: Date;
  }): RadarCollectedItem {
    return {
      ...row,
      publishedAtSource: row.publishedAtSource?.toISOString() ?? null,
      rawMetadataJson: (row.rawMetadataJson ?? {}) as Record<string, unknown>,
      firstCollectedAt: row.firstCollectedAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
    };
  }

  async getActiveScoringConfig(): Promise<RadarScoringConfig> {
    const active = await this.prisma.radarScoringConfig.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
    });
    return active ? this.mapConfig(active) : DEFAULT_RADAR_SCORING_CONFIG;
  }

  async saveScoringConfig(input: {
    readonly config: Omit<RadarScoringConfig, 'createdAt' | 'updatedAt'>;
    readonly actorUserId: string | null;
    readonly requestId: string | null;
    readonly reason: string | null;
  }): Promise<RadarScoringConfig> {
    return this.prisma.$transaction(async (tx) => {
      const prev = await tx.radarScoringConfig.findFirst({ where: { isActive: true } });
      await tx.radarScoringConfig.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });
      const created = await tx.radarScoringConfig.upsert({
        where: { version: input.config.version },
        create: { ...input.config, isActive: true },
        update: {
          isActive: true,
          relevanceWeight: input.config.relevanceWeight,
          impactWeight: input.config.impactWeight,
          recencyWeight: input.config.recencyWeight,
          reportingQualityWeight: input.config.reportingQualityWeight,
          audienceInterestWeight: input.config.audienceInterestWeight,
          minScoreThreshold: input.config.minScoreThreshold,
          recencyWindowHours: input.config.recencyWindowHours,
          clusterWindowHours: input.config.clusterWindowHours,
          clusterSimilarityThreshold: input.config.clusterSimilarityThreshold,
          createdByUserId: input.config.createdByUserId,
        },
      });
      await tx.radarTriageAuditEvent.create({
        data: {
          id: `taud_${crypto.randomUUID()}`,
          triageId: null,
          clusterId: null,
          actorUserId: input.actorUserId,
          action: 'CONFIG_UPDATED',
          reason: input.reason,
          requestId: input.requestId,
          beforeJson: { version: prev?.version ?? DEFAULT_RADAR_SCORING_CONFIG.version },
          afterJson: { version: created.version },
        },
      });
      return this.mapConfig(created);
    });
  }

  async listCollectedItemsForTriage(filter: {
    readonly itemIds?: readonly string[];
    readonly sourceId?: string;
    readonly onlyUntriaged?: boolean;
    readonly limit?: number;
  }): Promise<RadarCollectedItemWithSource[]> {
    const rows = await this.prisma.radarCollectedItem.findMany({
      where: {
        ...(filter.itemIds ? { id: { in: [...filter.itemIds] } } : {}),
        ...(filter.sourceId ? { sourceId: filter.sourceId } : {}),
        ...(filter.onlyUntriaged !== false ? { triage: { is: null } } : {}),
      },
      include: { source: true },
      orderBy: { firstCollectedAt: 'asc' },
      take: filter.limit ?? 50,
    });

    return rows.map((row) => ({
      item: this.mapCollectedItem(row),
      source: {
        id: row.source.id,
        slug: row.source.slug,
        name: row.source.name,
        organization: row.source.organization,
        category: row.source.category,
        language: row.source.language,
        topics: row.source.topics,
        approvedDomains: row.source.approvedDomains,
        approvedEndpoints: row.source.approvedEndpoints,
        sourceType: row.source.sourceType,
        independence: row.source.independence,
        fetchFormat: row.source.fetchFormat,
        fetchIntervalMinutes: row.source.fetchIntervalMinutes,
        maxItemsPerRun: row.source.maxItemsPerRun,
        maxRequestsPerHour: row.source.maxRequestsPerHour,
        status: row.source.status,
        isDemo: row.source.isDemo,
        ownerUserId: row.source.ownerUserId,
        rightsReviewedAt: row.source.rightsReviewedAt?.toISOString() ?? null,
        rightsReviewedById: row.source.rightsReviewedById,
        rightsVerificationRef: row.source.rightsVerificationRef,
        rightsNotes: row.source.rightsNotes,
        rights: {
          allowCollect: row.source.allowCollect,
          allowStore: row.source.allowStore,
          allowSendToAi: row.source.allowSendToAi,
          allowSummarize: row.source.allowSummarize,
          allowTranslate: row.source.allowTranslate,
          allowExcerptDisplay: row.source.allowExcerptDisplay,
          allowImageUse: row.source.allowImageUse,
        },
        createdAt: row.source.createdAt.toISOString(),
        updatedAt: row.source.updatedAt.toISOString(),
      } satisfies RadarSource,
    }));
  }

  async listRecentClusters(since: Date): Promise<RadarClusterCandidate[]> {
    const clusters = await this.prisma.radarEventCluster.findMany({
      where: { lastSeenAt: { gte: since } },
      include: {
        triages: {
          include: { collectedItem: true },
        },
      },
      orderBy: { lastSeenAt: 'desc' },
      take: 250,
    });

    return clusters.map((c) => ({
      cluster: this.mapCluster(c),
      items: c.triages.map((t) => ({
        collectedItemId: t.collectedItemId,
        sourceId: t.collectedItem.sourceId,
        normalizedUrl: t.normalizedUrl,
        titleTokens: t.titleTokens,
        publishedAtSource: t.collectedItem.publishedAtSource?.toISOString() ?? null,
      })),
    }));
  }

  async saveTriageResult(input: SaveTriageResultInput): Promise<RadarItemTriage> {
    return this.prisma.$transaction(async (tx) => {
      if (input.clusterMode.kind === 'CREATE') {
        const c = input.clusterMode.cluster;
        await tx.radarEventCluster.create({
          data: {
            id: c.id,
            clusterKey: c.clusterKey,
            canonicalTitle: c.canonicalTitle,
            normalizedTitle: c.normalizedTitle,
            primaryTopic: c.primaryTopic,
            leadItemId: c.leadItemId,
            itemCount: c.itemCount,
            distinctSourceCount: c.distinctSourceCount,
            highestScore: c.highestScore,
            isManuallyAdjusted: c.isManuallyAdjusted,
            firstSeenAt: new Date(c.firstSeenAt),
            lastSeenAt: new Date(c.lastSeenAt),
          },
        });
      } else {
        await tx.radarEventCluster.update({
          where: { id: input.clusterMode.clusterId },
          data: {
            primaryTopic: input.clusterMode.primaryTopic,
            lastSeenAt: new Date(input.clusterMode.lastSeenAt),
            itemCount: input.clusterMode.itemCount,
            distinctSourceCount: input.clusterMode.distinctSourceCount,
            highestScore: input.clusterMode.highestScore,
          },
        });
      }

      const saved = await tx.radarItemTriage.upsert({
        where: { collectedItemId: input.collectedItemId },
        create: {
          ...input.triage,
          titleTokens: [...input.triage.titleTokens],
          missingDataFlags: [...input.triage.missingDataFlags],
          scoreBreakdownJson: input.triage.scoreBreakdownJson as unknown as Prisma.InputJsonValue,
          aiDraftJson: (input.triage.aiDraftJson ?? undefined) as Prisma.InputJsonValue | undefined,
        },
        update: {
          clusterId: input.triage.clusterId,
          rulesVersion: input.triage.rulesVersion,
          normalizedTitle: input.triage.normalizedTitle,
          normalizedUrl: input.triage.normalizedUrl,
          titleTokens: [...input.triage.titleTokens],
          classifiedTopic: input.triage.classifiedTopic,
          metadataSufficiency: input.triage.metadataSufficiency,
          missingDataFlags: [...input.triage.missingDataFlags],
          isDuplicate: input.triage.isDuplicate,
          duplicateOfItemId: input.triage.duplicateOfItemId,
          decision: input.triage.decision,
          decisionReason: input.triage.decisionReason,
          totalScore: input.triage.totalScore,
          relevanceScore: input.triage.relevanceScore,
          impactScore: input.triage.impactScore,
          recencyScore: input.triage.recencyScore,
          reportingQualityScore: input.triage.reportingQualityScore,
          audienceInterestScore: input.triage.audienceInterestScore,
          scoreBreakdownJson: input.triage.scoreBreakdownJson as unknown as Prisma.InputJsonValue,
          scoreRationale: input.triage.scoreRationale,
          tieBreakerKey: input.triage.tieBreakerKey,
          aiStatus: input.triage.aiStatus,
          aiModelVersion: input.triage.aiModelVersion,
          aiPromptVersion: input.triage.aiPromptVersion,
          aiEstimatedCostCents: input.triage.aiEstimatedCostCents,
          aiDraftJson: (input.triage.aiDraftJson ?? undefined) as Prisma.InputJsonValue | undefined,
          aiLimitationReason: input.triage.aiLimitationReason,
        },
      });

      await tx.radarCollectedItem.update({
        where: { id: input.collectedItemId },
        data: { status: input.nextCollectedStatus },
      });

      for (const evt of input.auditEvents) {
        await tx.radarTriageAuditEvent.create({
          data: {
            id: evt.id,
            triageId: saved.id,
            clusterId: evt.clusterId,
            actorUserId: evt.actorUserId,
            action: evt.action,
            reason: evt.reason,
            requestId: evt.requestId,
            beforeJson: evt.beforeJson as Prisma.InputJsonValue,
            afterJson: evt.afterJson as Prisma.InputJsonValue,
          },
        });
      }

      return this.mapTriage(saved);
    });
  }

  private async recomputeClusterStatsTx(
    tx: Prisma.TransactionClient,
    clusterId: string,
  ): Promise<void> {
    const members = await tx.radarItemTriage.findMany({
      where: { clusterId },
      include: { collectedItem: { select: { sourceId: true } } },
      orderBy: [{ totalScore: 'desc' }, { tieBreakerKey: 'asc' }],
    });
    const distinctSources = new Set(members.map((m) => m.collectedItem.sourceId));
    await tx.radarEventCluster.update({
      where: { id: clusterId },
      data: {
        itemCount: members.length,
        distinctSourceCount: distinctSources.size,
        highestScore: members[0]?.totalScore ?? 0,
        leadItemId: members[0]?.collectedItemId ?? null,
        isManuallyAdjusted: true,
      },
    });
  }

  async listTriages(filter: {
    readonly decision?: RadarTriageDecision;
    readonly clusterId?: string;
    readonly topic?: string;
    readonly limit?: number;
  }): Promise<RadarTriageWithContext[]> {
    const rows = await this.prisma.radarItemTriage.findMany({
      where: {
        ...(filter.decision ? { decision: filter.decision } : {}),
        ...(filter.clusterId ? { clusterId: filter.clusterId } : {}),
        ...(filter.topic ? { classifiedTopic: filter.topic } : {}),
      },
      include: {
        cluster: true,
        collectedItem: { include: { source: true } },
      },
      orderBy: [{ totalScore: 'desc' }, { tieBreakerKey: 'asc' }],
      take: filter.limit ?? 100,
    });

    return rows.map((row) => ({
      triage: this.mapTriage(row),
      item: this.mapCollectedItem(row.collectedItem),
      source: {
        id: row.collectedItem.source.id,
        name: row.collectedItem.source.name,
        organization: row.collectedItem.source.organization,
        category: row.collectedItem.source.category,
        sourceType: row.collectedItem.source.sourceType,
        independence: row.collectedItem.source.independence,
        language: row.collectedItem.source.language,
        rights: {
          allowCollect: row.collectedItem.source.allowCollect,
          allowStore: row.collectedItem.source.allowStore,
          allowSendToAi: row.collectedItem.source.allowSendToAi,
          allowSummarize: row.collectedItem.source.allowSummarize,
          allowTranslate: row.collectedItem.source.allowTranslate,
          allowExcerptDisplay: row.collectedItem.source.allowExcerptDisplay,
          allowImageUse: row.collectedItem.source.allowImageUse,
        },
      },
      cluster: this.mapCluster(row.cluster),
    }));
  }

  async findTriageByItemId(collectedItemId: string): Promise<RadarTriageWithContext | null> {
    const row = await this.prisma.radarItemTriage.findUnique({
      where: { collectedItemId },
      include: {
        cluster: true,
        collectedItem: { include: { source: true } },
      },
    });
    if (!row) return null;
    return {
      triage: this.mapTriage(row),
      item: this.mapCollectedItem(row.collectedItem),
      source: {
        id: row.collectedItem.source.id,
        name: row.collectedItem.source.name,
        organization: row.collectedItem.source.organization,
        category: row.collectedItem.source.category,
        sourceType: row.collectedItem.source.sourceType,
        independence: row.collectedItem.source.independence,
        language: row.collectedItem.source.language,
        rights: {
          allowCollect: row.collectedItem.source.allowCollect,
          allowStore: row.collectedItem.source.allowStore,
          allowSendToAi: row.collectedItem.source.allowSendToAi,
          allowSummarize: row.collectedItem.source.allowSummarize,
          allowTranslate: row.collectedItem.source.allowTranslate,
          allowExcerptDisplay: row.collectedItem.source.allowExcerptDisplay,
          allowImageUse: row.collectedItem.source.allowImageUse,
        },
      },
      cluster: this.mapCluster(row.cluster),
    };
  }

  async listClusters(filter: { readonly limit?: number }): Promise<RadarEventCluster[]> {
    const rows = await this.prisma.radarEventCluster.findMany({
      orderBy: [{ highestScore: 'desc' }, { lastSeenAt: 'desc' }],
      take: filter.limit ?? 100,
    });
    return rows.map((r) => this.mapCluster(r));
  }

  async findClusterById(clusterId: string): Promise<RadarEventCluster | null> {
    const row = await this.prisma.radarEventCluster.findUnique({ where: { id: clusterId } });
    return row ? this.mapCluster(row) : null;
  }

  async moveItemToCluster(input: {
    readonly collectedItemId: string;
    readonly targetClusterId: string;
    readonly actorUserId: string;
    readonly reason: string;
    readonly requestId: string | null;
  }): Promise<RadarTriageWithContext> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.radarItemTriage.findUnique({
        where: { collectedItemId: input.collectedItemId },
      });
      if (!existing) {
        throw new ApiDomainError({
          code: 'RADAR_TRIAGE_NOT_FOUND',
          message: 'Triagem da pauta não encontrada.',
          statusCode: 404,
        });
      }
      const prevClusterId = existing.clusterId;
      await tx.radarItemTriage.update({
        where: { id: existing.id },
        data: {
          clusterId: input.targetClusterId,
          isDuplicate: false,
          duplicateOfItemId: null,
        },
      });
      await this.recomputeClusterStatsTx(tx, prevClusterId);
      await this.recomputeClusterStatsTx(tx, input.targetClusterId);
      await tx.radarTriageAuditEvent.create({
        data: {
          id: `taud_${crypto.randomUUID()}`,
          triageId: existing.id,
          clusterId: input.targetClusterId,
          actorUserId: input.actorUserId,
          action: 'ITEM_MOVED_CLUSTER',
          reason: input.reason,
          requestId: input.requestId,
          beforeJson: { clusterId: prevClusterId },
          afterJson: { clusterId: input.targetClusterId },
        },
      });
    });
    return (await this.findTriageByItemId(input.collectedItemId))!;
  }

  async splitItemToNewCluster(input: {
    readonly collectedItemId: string;
    readonly newClusterId: string;
    readonly newClusterKey: string;
    readonly actorUserId: string;
    readonly reason: string;
    readonly requestId: string | null;
  }): Promise<RadarTriageWithContext> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.radarItemTriage.findUnique({
        where: { collectedItemId: input.collectedItemId },
        include: { collectedItem: true },
      });
      if (!existing) {
        throw new ApiDomainError({
          code: 'RADAR_TRIAGE_NOT_FOUND',
          message: 'Triagem da pauta não encontrada.',
          statusCode: 404,
        });
      }
      const prevClusterId = existing.clusterId;
      await tx.radarEventCluster.create({
        data: {
          id: input.newClusterId,
          clusterKey: input.newClusterKey,
          canonicalTitle: existing.collectedItem.title,
          normalizedTitle: existing.normalizedTitle,
          primaryTopic: existing.classifiedTopic,
          leadItemId: existing.collectedItemId,
          itemCount: 1,
          distinctSourceCount: 1,
          highestScore: existing.totalScore,
          isManuallyAdjusted: true,
          firstSeenAt:
            existing.collectedItem.publishedAtSource ?? existing.collectedItem.firstCollectedAt,
          lastSeenAt: new Date(),
        },
      });
      await tx.radarItemTriage.update({
        where: { id: existing.id },
        data: {
          clusterId: input.newClusterId,
          isDuplicate: false,
          duplicateOfItemId: null,
        },
      });
      await this.recomputeClusterStatsTx(tx, prevClusterId);
      await tx.radarTriageAuditEvent.create({
        data: {
          id: `taud_${crypto.randomUUID()}`,
          triageId: existing.id,
          clusterId: input.newClusterId,
          actorUserId: input.actorUserId,
          action: 'ITEM_SPLIT_CLUSTER',
          reason: input.reason,
          requestId: input.requestId,
          beforeJson: { clusterId: prevClusterId },
          afterJson: { clusterId: input.newClusterId },
        },
      });
    });
    return (await this.findTriageByItemId(input.collectedItemId))!;
  }

  async mergeClusters(input: {
    readonly sourceClusterId: string;
    readonly targetClusterId: string;
    readonly actorUserId: string;
    readonly reason: string;
    readonly requestId: string | null;
  }): Promise<RadarEventCluster> {
    const merged = await this.prisma.$transaction(async (tx) => {
      const source = await tx.radarEventCluster.findUnique({
        where: { id: input.sourceClusterId },
      });
      const target = await tx.radarEventCluster.findUnique({
        where: { id: input.targetClusterId },
      });
      if (!source || !target) {
        throw new ApiDomainError({
          code: 'RADAR_CLUSTER_NOT_FOUND',
          message: 'Agrupamento não encontrado.',
          statusCode: 404,
        });
      }
      await tx.radarItemTriage.updateMany({
        where: { clusterId: input.sourceClusterId },
        data: { clusterId: input.targetClusterId },
      });
      await this.recomputeClusterStatsTx(tx, input.targetClusterId);
      await tx.radarEventCluster.delete({ where: { id: input.sourceClusterId } });
      await tx.radarTriageAuditEvent.create({
        data: {
          id: `taud_${crypto.randomUUID()}`,
          triageId: null,
          clusterId: input.targetClusterId,
          actorUserId: input.actorUserId,
          action: 'CLUSTERS_MERGED',
          reason: input.reason,
          requestId: input.requestId,
          beforeJson: { sourceClusterId: input.sourceClusterId },
          afterJson: { targetClusterId: input.targetClusterId },
        },
      });
      return tx.radarEventCluster.findUniqueOrThrow({ where: { id: input.targetClusterId } });
    });
    return this.mapCluster(merged);
  }

  async overrideDecision(input: {
    readonly collectedItemId: string;
    readonly decision: RadarTriageDecision;
    readonly reason: string;
    readonly actorUserId: string;
    readonly requestId: string | null;
  }): Promise<RadarTriageWithContext> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.radarItemTriage.findUnique({
        where: { collectedItemId: input.collectedItemId },
      });
      if (!existing) {
        throw new ApiDomainError({
          code: 'RADAR_TRIAGE_NOT_FOUND',
          message: 'Triagem da pauta não encontrada.',
          statusCode: 404,
        });
      }
      await tx.radarItemTriage.update({
        where: { id: existing.id },
        data: {
          decision: input.decision,
          decisionReason: input.reason,
          isManuallyOverridden: true,
        },
      });
      await tx.radarCollectedItem.update({
        where: { id: input.collectedItemId },
        data: {
          status:
            input.decision === 'DISCARDED' || input.decision === 'DUPLICATE'
              ? 'DISCARDED'
              : 'READY_FOR_TRIAGE',
        },
      });
      await tx.radarTriageAuditEvent.create({
        data: {
          id: `taud_${crypto.randomUUID()}`,
          triageId: existing.id,
          clusterId: existing.clusterId,
          actorUserId: input.actorUserId,
          action: 'DECISION_OVERRIDDEN',
          reason: input.reason,
          requestId: input.requestId,
          beforeJson: { decision: existing.decision },
          afterJson: { decision: input.decision },
        },
      });
    });
    return (await this.findTriageByItemId(input.collectedItemId))!;
  }

  async listAuditEvents(filter: {
    readonly triageId?: string;
    readonly clusterId?: string;
    readonly limit?: number;
  }): Promise<RadarTriageAuditEvent[]> {
    const rows = await this.prisma.radarTriageAuditEvent.findMany({
      where: {
        ...(filter.triageId ? { triageId: filter.triageId } : {}),
        ...(filter.clusterId ? { clusterId: filter.clusterId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: filter.limit ?? 100,
    });
    return rows.map((r) => ({
      ...r,
      beforeJson: (r.beforeJson ?? {}) as Record<string, unknown>,
      afterJson: (r.afterJson ?? {}) as Record<string, unknown>,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}
