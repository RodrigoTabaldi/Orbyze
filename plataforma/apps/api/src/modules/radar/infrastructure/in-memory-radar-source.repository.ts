import crypto from 'node:crypto';
import type {
  CreateRadarSourceRecordInput,
  ListRadarSourcesFilter,
  RadarSourceRepository,
  TransitionRadarSourceStatusInput,
  UpdateRadarSourceRecordInput,
} from '../application/radar-source.port.js';
import type { RadarSource, RadarSourceAuditEvent } from '../domain/radar-source.entity.js';

export class InMemoryRadarSourceRepository implements RadarSourceRepository {
  private readonly sources = new Map<string, RadarSource>();
  private readonly audits = new Map<string, RadarSourceAuditEvent[]>();

  async countNonArchivedSources(): Promise<number> {
    let count = 0;
    for (const source of this.sources.values()) {
      if (source.status !== 'ARCHIVED') {
        count += 1;
      }
    }
    return count;
  }

  async listSources(filter: ListRadarSourcesFilter): Promise<RadarSource[]> {
    const q = filter.q?.trim().toLowerCase();
    return [...this.sources.values()]
      .filter((item) => {
        if (filter.status && item.status !== filter.status) {
          return false;
        }
        if (filter.category && item.category !== filter.category) {
          return false;
        }
        if (filter.independence && item.independence !== filter.independence) {
          return false;
        }
        if (!filter.includeDemo && item.isDemo) {
          return false;
        }
        if (
          q &&
          !item.name.toLowerCase().includes(q) &&
          !item.organization.toLowerCase().includes(q) &&
          !item.slug.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
  }

  async listCollectibleSources(): Promise<RadarSource[]> {
    return [...this.sources.values()].filter(
      (item) =>
        item.status === 'APPROVED' &&
        !item.isDemo &&
        item.rights.allowCollect === 'ALLOWED' &&
        item.rights.allowStore === 'ALLOWED',
    );
  }

  async findById(id: string): Promise<RadarSource | null> {
    return this.sources.get(id) ?? null;
  }

  async findBySlug(slug: string): Promise<RadarSource | null> {
    for (const item of this.sources.values()) {
      if (item.slug === slug) {
        return item;
      }
    }
    return null;
  }

  async listAuditEvents(sourceId: string): Promise<RadarSourceAuditEvent[]> {
    return [...(this.audits.get(sourceId) ?? [])].sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
    );
  }

  async createSource(input: CreateRadarSourceRecordInput): Promise<RadarSource> {
    const now = new Date().toISOString();
    const record: RadarSource = {
      id: input.id,
      slug: input.slug,
      name: input.name,
      organization: input.organization,
      category: input.category,
      language: input.language,
      topics: [...input.topics],
      approvedDomains: [...input.approvedDomains],
      approvedEndpoints: [...input.approvedEndpoints],
      sourceType: input.sourceType,
      independence: input.independence,
      fetchFormat: input.fetchFormat,
      fetchIntervalMinutes: input.fetchIntervalMinutes,
      maxItemsPerRun: input.maxItemsPerRun,
      maxRequestsPerHour: input.maxRequestsPerHour,
      status: 'DRAFT',
      isDemo: input.isDemo,
      ownerUserId: input.ownerUserId,
      rightsReviewedAt: null,
      rightsReviewedById: null,
      rightsVerificationRef: input.rightsVerificationRef,
      rightsNotes: input.rightsNotes,
      rights: { ...input.rights },
      createdAt: now,
      updatedAt: now,
    };

    this.sources.set(record.id, record);
    this.audits.set(record.id, [
      {
        id: `raud_${crypto.randomUUID().replace(/-/g, '')}`,
        sourceId: record.id,
        actorUserId: input.actorUserId,
        action: 'CREATED',
        fromStatus: null,
        toStatus: 'DRAFT',
        reason: null,
        requestId: input.requestId,
        snapshotJson: {
          slug: record.slug,
          isDemo: record.isDemo,
          rights: record.rights,
        },
        createdAt: now,
      },
    ]);

    return record;
  }

  async updateSource(input: UpdateRadarSourceRecordInput): Promise<RadarSource> {
    const existing = this.sources.get(input.id);
    if (!existing) {
      throw new Error(`Fonte ${input.id} não encontrada.`);
    }
    const now = new Date().toISOString();
    const updated: RadarSource = {
      ...existing,
      name: input.name,
      organization: input.organization,
      category: input.category,
      language: input.language,
      topics: [...input.topics],
      approvedDomains: [...input.approvedDomains],
      approvedEndpoints: [...input.approvedEndpoints],
      sourceType: input.sourceType,
      independence: input.independence,
      fetchFormat: input.fetchFormat,
      fetchIntervalMinutes: input.fetchIntervalMinutes,
      maxItemsPerRun: input.maxItemsPerRun,
      maxRequestsPerHour: input.maxRequestsPerHour,
      ownerUserId: input.ownerUserId,
      rightsReviewedAt: input.rightsReviewedAt,
      rightsReviewedById: input.rightsReviewedById,
      rightsVerificationRef: input.rightsVerificationRef,
      rightsNotes: input.rightsNotes,
      rights: { ...input.rights },
      updatedAt: now,
    };

    this.sources.set(updated.id, updated);
    const list = this.audits.get(updated.id) ?? [];
    list.push({
      id: `raud_${crypto.randomUUID().replace(/-/g, '')}`,
      sourceId: updated.id,
      actorUserId: input.actorUserId,
      action: input.auditAction,
      fromStatus: existing.status,
      toStatus: updated.status,
      reason: input.reason,
      requestId: input.requestId,
      snapshotJson: input.snapshotJson,
      createdAt: now,
    });
    this.audits.set(updated.id, list);

    return updated;
  }

  async transitionStatus(input: TransitionRadarSourceStatusInput): Promise<RadarSource> {
    const existing = this.sources.get(input.id);
    if (!existing) {
      throw new Error(`Fonte ${input.id} não encontrada.`);
    }
    const now = new Date().toISOString();
    const updated: RadarSource = {
      ...existing,
      status: input.toStatus,
      rightsReviewedAt:
        input.rightsReviewedAt !== undefined ? input.rightsReviewedAt : existing.rightsReviewedAt,
      rightsReviewedById:
        input.rightsReviewedById !== undefined
          ? input.rightsReviewedById
          : existing.rightsReviewedById,
      updatedAt: now,
    };

    this.sources.set(updated.id, updated);
    const list = this.audits.get(updated.id) ?? [];
    list.push({
      id: `raud_${crypto.randomUUID().replace(/-/g, '')}`,
      sourceId: updated.id,
      actorUserId: input.actorUserId,
      action: input.auditAction,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      reason: input.reason,
      requestId: input.requestId,
      snapshotJson: input.snapshotJson,
      createdAt: now,
    });
    this.audits.set(updated.id, list);

    return updated;
  }
}
