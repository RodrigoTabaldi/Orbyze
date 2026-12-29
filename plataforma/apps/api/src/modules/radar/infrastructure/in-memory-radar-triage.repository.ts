import crypto from 'node:crypto';
import { ApiDomainError } from '../../../common/api-error.js';
import type { RadarCollectedItem } from '../domain/radar-collection.entity.js';
import type { RadarSource } from '../domain/radar-source.entity.js';
import {
  DEFAULT_RADAR_SCORING_CONFIG,
  type RadarEventCluster,
  type RadarItemTriage,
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

export class InMemoryRadarTriageRepository implements RadarTriageRepository {
  private readonly configs = new Map<string, RadarScoringConfig>([
    [DEFAULT_RADAR_SCORING_CONFIG.id, DEFAULT_RADAR_SCORING_CONFIG],
  ]);
  private readonly sources = new Map<string, RadarSource>();
  private readonly collectedItems = new Map<string, RadarCollectedItem>();
  private readonly clusters = new Map<string, RadarEventCluster>();
  private readonly triages = new Map<string, RadarItemTriage>(); // key: collectedItemId
  private readonly auditEvents: RadarTriageAuditEvent[] = [];

  seedSource(source: RadarSource): void {
    this.sources.set(source.id, source);
  }

  seedCollectedItem(item: RadarCollectedItem): void {
    this.collectedItems.set(item.id, item);
  }

  getCollectedItem(id: string): RadarCollectedItem | undefined {
    return this.collectedItems.get(id);
  }

  async getActiveScoringConfig(): Promise<RadarScoringConfig> {
    const active = [...this.configs.values()].find((c) => c.isActive);
    return active ?? DEFAULT_RADAR_SCORING_CONFIG;
  }

  async saveScoringConfig(input: {
    readonly config: Omit<RadarScoringConfig, 'createdAt' | 'updatedAt'>;
    readonly actorUserId: string | null;
    readonly requestId: string | null;
    readonly reason: string | null;
  }): Promise<RadarScoringConfig> {
    const now = new Date().toISOString();
    const prev = await this.getActiveScoringConfig();
    for (const [id, existing] of this.configs.entries()) {
      if (existing.isActive) {
        this.configs.set(id, { ...existing, isActive: false, updatedAt: now });
      }
    }
    const created: RadarScoringConfig = {
      ...input.config,
      createdAt: now,
      updatedAt: now,
    };
    this.configs.set(created.id, created);
    this.auditEvents.push({
      id: `taud_${crypto.randomUUID()}`,
      triageId: null,
      clusterId: null,
      actorUserId: input.actorUserId,
      action: 'CONFIG_UPDATED',
      reason: input.reason,
      requestId: input.requestId,
      beforeJson: { version: prev.version },
      afterJson: { version: created.version },
      createdAt: now,
    });
    return created;
  }

  async listCollectedItemsForTriage(filter: {
    readonly itemIds?: readonly string[];
    readonly sourceId?: string;
    readonly onlyUntriaged?: boolean;
    readonly limit?: number;
  }): Promise<RadarCollectedItemWithSource[]> {
    const itemIdSet = filter.itemIds ? new Set(filter.itemIds) : null;
    const result: RadarCollectedItemWithSource[] = [];
    for (const item of this.collectedItems.values()) {
      if (itemIdSet && !itemIdSet.has(item.id)) continue;
      if (filter.sourceId && item.sourceId !== filter.sourceId) continue;
      if (filter.onlyUntriaged !== false && this.triages.has(item.id)) continue;
      const source = this.sources.get(item.sourceId);
      if (!source) continue;
      result.push({ item, source });
    }
    result.sort((a, b) => a.item.firstCollectedAt.localeCompare(b.item.firstCollectedAt));
    return result.slice(0, filter.limit ?? 50);
  }

  async listRecentClusters(since: Date): Promise<RadarClusterCandidate[]> {
    const sinceMs = since.getTime();
    const out: RadarClusterCandidate[] = [];
    for (const cluster of this.clusters.values()) {
      if (new Date(cluster.lastSeenAt).getTime() < sinceMs) continue;
      const items = [...this.triages.values()]
        .filter((t) => t.clusterId === cluster.id)
        .map((t) => {
          const item = this.collectedItems.get(t.collectedItemId)!;
          return {
            collectedItemId: t.collectedItemId,
            sourceId: item.sourceId,
            normalizedUrl: t.normalizedUrl,
            titleTokens: t.titleTokens,
            publishedAtSource: item.publishedAtSource,
          };
        });
      out.push({ cluster, items });
    }
    return out;
  }

  async saveTriageResult(input: SaveTriageResultInput): Promise<RadarItemTriage> {
    const now = new Date().toISOString();
    const item = this.collectedItems.get(input.collectedItemId);
    if (!item) {
      throw new ApiDomainError({
        code: 'RADAR_ITEM_NOT_FOUND',
        message: 'Pauta coletada não encontrada.',
        statusCode: 404,
      });
    }

    if (input.clusterMode.kind === 'CREATE') {
      this.clusters.set(input.clusterMode.cluster.id, {
        ...input.clusterMode.cluster,
        createdAt: now,
        updatedAt: now,
      });
    } else {
      const existingCluster = this.clusters.get(input.clusterMode.clusterId);
      if (existingCluster) {
        this.clusters.set(existingCluster.id, {
          ...existingCluster,
          primaryTopic: input.clusterMode.primaryTopic,
          lastSeenAt: input.clusterMode.lastSeenAt,
          itemCount: input.clusterMode.itemCount,
          distinctSourceCount: input.clusterMode.distinctSourceCount,
          highestScore: input.clusterMode.highestScore,
          updatedAt: now,
        });
      }
    }

    const triage: RadarItemTriage = {
      ...input.triage,
      triagedAt: now,
      updatedAt: now,
    };
    this.triages.set(input.collectedItemId, triage);
    this.collectedItems.set(item.id, {
      ...item,
      status: input.nextCollectedStatus,
    });

    for (const evt of input.auditEvents) {
      this.auditEvents.push({ ...evt, createdAt: now });
    }

    return triage;
  }

  private buildContext(triage: RadarItemTriage): RadarTriageWithContext | null {
    const item = this.collectedItems.get(triage.collectedItemId);
    const cluster = this.clusters.get(triage.clusterId);
    if (!item || !cluster) return null;
    const source = this.sources.get(item.sourceId);
    if (!source) return null;
    return {
      triage,
      item,
      source: {
        id: source.id,
        name: source.name,
        organization: source.organization,
        category: source.category,
        sourceType: source.sourceType,
        independence: source.independence,
        language: source.language,
        rights: source.rights,
      },
      cluster,
    };
  }

  private recomputeClusterStats(clusterId: string): void {
    const cluster = this.clusters.get(clusterId);
    if (!cluster) return;
    const members = [...this.triages.values()].filter((t) => t.clusterId === clusterId);
    const sourceIds = new Set<string>();
    let highest = 0;
    let leadItemId: string | null = null;
    for (const m of members) {
      const item = this.collectedItems.get(m.collectedItemId);
      if (item) sourceIds.add(item.sourceId);
      if (m.totalScore >= highest) {
        highest = m.totalScore;
        leadItemId = m.collectedItemId;
      }
    }
    this.clusters.set(clusterId, {
      ...cluster,
      itemCount: members.length,
      distinctSourceCount: sourceIds.size,
      highestScore: highest,
      leadItemId,
      isManuallyAdjusted: true,
      updatedAt: new Date().toISOString(),
    });
  }

  async listTriages(filter: {
    readonly decision?: RadarTriageDecision;
    readonly clusterId?: string;
    readonly topic?: string;
    readonly limit?: number;
  }): Promise<RadarTriageWithContext[]> {
    const rows: RadarTriageWithContext[] = [];
    for (const triage of this.triages.values()) {
      if (filter.decision && triage.decision !== filter.decision) continue;
      if (filter.clusterId && triage.clusterId !== filter.clusterId) continue;
      if (filter.topic && triage.classifiedTopic !== filter.topic) continue;
      const ctx = this.buildContext(triage);
      if (ctx) rows.push(ctx);
    }
    rows.sort((a, b) => {
      if (b.triage.totalScore !== a.triage.totalScore) {
        return b.triage.totalScore - a.triage.totalScore;
      }
      return a.triage.tieBreakerKey.localeCompare(b.triage.tieBreakerKey);
    });
    return rows.slice(0, filter.limit ?? 100);
  }

  async findTriageByItemId(collectedItemId: string): Promise<RadarTriageWithContext | null> {
    const triage = this.triages.get(collectedItemId);
    return triage ? this.buildContext(triage) : null;
  }

  async listClusters(filter: { readonly limit?: number }): Promise<RadarEventCluster[]> {
    return [...this.clusters.values()]
      .sort((a, b) => b.highestScore - a.highestScore)
      .slice(0, filter.limit ?? 100);
  }

  async findClusterById(clusterId: string): Promise<RadarEventCluster | null> {
    return this.clusters.get(clusterId) ?? null;
  }

  async moveItemToCluster(input: {
    readonly collectedItemId: string;
    readonly targetClusterId: string;
    readonly actorUserId: string;
    readonly reason: string;
    readonly requestId: string | null;
  }): Promise<RadarTriageWithContext> {
    const existing = this.triages.get(input.collectedItemId);
    if (!existing) {
      throw new ApiDomainError({
        code: 'RADAR_TRIAGE_NOT_FOUND',
        message: 'Triagem da pauta não encontrada.',
        statusCode: 404,
      });
    }
    const prevClusterId = existing.clusterId;
    const now = new Date().toISOString();
    const updated: RadarItemTriage = {
      ...existing,
      clusterId: input.targetClusterId,
      isDuplicate: false,
      duplicateOfItemId: null,
      updatedAt: now,
    };
    this.triages.set(input.collectedItemId, updated);
    this.recomputeClusterStats(prevClusterId);
    this.recomputeClusterStats(input.targetClusterId);
    this.auditEvents.push({
      id: `taud_${crypto.randomUUID()}`,
      triageId: existing.id,
      clusterId: input.targetClusterId,
      actorUserId: input.actorUserId,
      action: 'ITEM_MOVED_CLUSTER',
      reason: input.reason,
      requestId: input.requestId,
      beforeJson: { clusterId: prevClusterId },
      afterJson: { clusterId: input.targetClusterId },
      createdAt: now,
    });
    return this.buildContext(updated)!;
  }

  async splitItemToNewCluster(input: {
    readonly collectedItemId: string;
    readonly newClusterId: string;
    readonly newClusterKey: string;
    readonly actorUserId: string;
    readonly reason: string;
    readonly requestId: string | null;
  }): Promise<RadarTriageWithContext> {
    const existing = this.triages.get(input.collectedItemId);
    const item = this.collectedItems.get(input.collectedItemId);
    if (!existing || !item) {
      throw new ApiDomainError({
        code: 'RADAR_TRIAGE_NOT_FOUND',
        message: 'Triagem da pauta não encontrada.',
        statusCode: 404,
      });
    }
    const prevClusterId = existing.clusterId;
    const now = new Date().toISOString();
    this.clusters.set(input.newClusterId, {
      id: input.newClusterId,
      clusterKey: input.newClusterKey,
      canonicalTitle: item.title,
      normalizedTitle: existing.normalizedTitle,
      primaryTopic: existing.classifiedTopic,
      leadItemId: item.id,
      itemCount: 1,
      distinctSourceCount: 1,
      highestScore: existing.totalScore,
      isManuallyAdjusted: true,
      firstSeenAt: item.publishedAtSource ?? item.firstCollectedAt,
      lastSeenAt: now,
      createdAt: now,
      updatedAt: now,
    });
    const updated: RadarItemTriage = {
      ...existing,
      clusterId: input.newClusterId,
      isDuplicate: false,
      duplicateOfItemId: null,
      updatedAt: now,
    };
    this.triages.set(input.collectedItemId, updated);
    this.recomputeClusterStats(prevClusterId);
    this.auditEvents.push({
      id: `taud_${crypto.randomUUID()}`,
      triageId: existing.id,
      clusterId: input.newClusterId,
      actorUserId: input.actorUserId,
      action: 'ITEM_SPLIT_CLUSTER',
      reason: input.reason,
      requestId: input.requestId,
      beforeJson: { clusterId: prevClusterId },
      afterJson: { clusterId: input.newClusterId },
      createdAt: now,
    });
    return this.buildContext(updated)!;
  }

  async mergeClusters(input: {
    readonly sourceClusterId: string;
    readonly targetClusterId: string;
    readonly actorUserId: string;
    readonly reason: string;
    readonly requestId: string | null;
  }): Promise<RadarEventCluster> {
    const sourceCluster = this.clusters.get(input.sourceClusterId);
    const targetCluster = this.clusters.get(input.targetClusterId);
    if (!sourceCluster || !targetCluster) {
      throw new ApiDomainError({
        code: 'RADAR_CLUSTER_NOT_FOUND',
        message: 'Agrupamento não encontrado.',
        statusCode: 404,
      });
    }
    const now = new Date().toISOString();
    for (const [itemId, triage] of this.triages.entries()) {
      if (triage.clusterId === input.sourceClusterId) {
        this.triages.set(itemId, { ...triage, clusterId: input.targetClusterId, updatedAt: now });
      }
    }
    this.recomputeClusterStats(input.targetClusterId);
    this.clusters.delete(input.sourceClusterId);
    this.auditEvents.push({
      id: `taud_${crypto.randomUUID()}`,
      triageId: null,
      clusterId: input.targetClusterId,
      actorUserId: input.actorUserId,
      action: 'CLUSTERS_MERGED',
      reason: input.reason,
      requestId: input.requestId,
      beforeJson: { sourceClusterId: input.sourceClusterId },
      afterJson: { targetClusterId: input.targetClusterId },
      createdAt: now,
    });
    return this.clusters.get(input.targetClusterId)!;
  }

  async overrideDecision(input: {
    readonly collectedItemId: string;
    readonly decision: RadarTriageDecision;
    readonly reason: string;
    readonly actorUserId: string;
    readonly requestId: string | null;
  }): Promise<RadarTriageWithContext> {
    const existing = this.triages.get(input.collectedItemId);
    const item = this.collectedItems.get(input.collectedItemId);
    if (!existing || !item) {
      throw new ApiDomainError({
        code: 'RADAR_TRIAGE_NOT_FOUND',
        message: 'Triagem da pauta não encontrada.',
        statusCode: 404,
      });
    }
    const now = new Date().toISOString();
    const updated: RadarItemTriage = {
      ...existing,
      decision: input.decision,
      decisionReason: input.reason,
      isManuallyOverridden: true,
      updatedAt: now,
    };
    this.triages.set(input.collectedItemId, updated);
    this.collectedItems.set(item.id, {
      ...item,
      status:
        input.decision === 'DISCARDED' || input.decision === 'DUPLICATE'
          ? 'DISCARDED'
          : 'READY_FOR_TRIAGE',
    });
    this.auditEvents.push({
      id: `taud_${crypto.randomUUID()}`,
      triageId: existing.id,
      clusterId: existing.clusterId,
      actorUserId: input.actorUserId,
      action: 'DECISION_OVERRIDDEN',
      reason: input.reason,
      requestId: input.requestId,
      beforeJson: { decision: existing.decision },
      afterJson: { decision: input.decision },
      createdAt: now,
    });
    return this.buildContext(updated)!;
  }

  async listAuditEvents(filter: {
    readonly triageId?: string;
    readonly clusterId?: string;
    readonly limit?: number;
  }): Promise<RadarTriageAuditEvent[]> {
    return this.auditEvents
      .filter(
        (e) =>
          (!filter.triageId || e.triageId === filter.triageId) &&
          (!filter.clusterId || e.clusterId === filter.clusterId),
      )
      .slice(-(filter.limit ?? 100))
      .reverse();
  }
}
