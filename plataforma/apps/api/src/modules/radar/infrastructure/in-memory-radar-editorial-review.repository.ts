import crypto from 'node:crypto';
import type {
  ListRadarPitchesFilter,
  RadarEditorialReviewRepository,
  TransitionPitchRecordInput,
  UpsertPitchDraftRecordInput,
} from '../application/radar-editorial-review.port.js';
import type {
  RadarEditorialPitch,
  RadarPitchAuditEvent,
} from '../domain/radar-editorial-review.entity.js';

export class InMemoryRadarEditorialReviewRepository implements RadarEditorialReviewRepository {
  private readonly pitches = new Map<string, RadarEditorialPitch>();
  private readonly audits = new Map<string, RadarPitchAuditEvent[]>();

  seedPitch(pitch: RadarEditorialPitch, events: RadarPitchAuditEvent[] = []): void {
    this.pitches.set(pitch.id, pitch);
    this.audits.set(pitch.id, [...events]);
  }

  async resolveAutoPublishActor(): Promise<{ userId: string; displayName: string }> {
    return { userId: 'usr_auto_radar', displayName: 'Radar Automático' };
  }

  async listAutoPublishCandidateItemIds(input: {
    readonly sourceId?: string;
    readonly limit: number;
  }): Promise<string[]> {
    return [...this.pitches.values()]
      .filter(
        (p) =>
          (!input.sourceId || p.sourceId === input.sourceId) &&
          p.status === 'PENDING_REVIEW' &&
          p.triage.decision === 'READY_FOR_REVIEW' &&
          !p.sourceRights.isDemo &&
          p.sourceRights.sourceStatus === 'APPROVED' &&
          p.sourceRights.allowCollect === 'ALLOWED' &&
          p.sourceRights.allowStore === 'ALLOWED',
      )
      .slice(0, input.limit)
      .map((p) => p.collectedItemId);
  }

  async listPitches(filter: ListRadarPitchesFilter): Promise<RadarEditorialPitch[]> {
    let items = [...this.pitches.values()];
    if (!filter.status) {
      items = items.filter(
        (item) =>
          item.status !== 'PENDING_REVIEW' ||
          (item.triage.decision !== 'DISCARDED' && item.triage.decision !== 'DUPLICATE'),
      );
    }
    if (filter.status) {
      items = items.filter((item) => item.status === filter.status);
    }
    if (filter.sourceId) {
      items = items.filter((item) => item.sourceId === filter.sourceId);
    }
    if (filter.aiUsed !== undefined) {
      items = items.filter((item) => item.aiUsed === filter.aiUsed);
    }
    if (filter.q) {
      const needle = filter.q.toLowerCase();
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(needle) ||
          (item.summary ?? '').toLowerCase().includes(needle) ||
          item.sourceRights.sourceName.toLowerCase().includes(needle),
      );
    }
    return items.slice(0, filter.limit ?? 50);
  }

  async findPitchByIdOrItemId(id: string): Promise<RadarEditorialPitch | null> {
    const direct = this.pitches.get(id);
    if (direct) {
      return direct;
    }
    for (const item of this.pitches.values()) {
      if (item.collectedItemId === id) {
        return item;
      }
    }
    return null;
  }

  async ensurePitchForCollectedItem(): Promise<RadarEditorialPitch | null> {
    return null;
  }

  async listAuditEvents(pitchId: string): Promise<RadarPitchAuditEvent[]> {
    return [...(this.audits.get(pitchId) ?? [])];
  }

  async savePitchDraft(input: UpsertPitchDraftRecordInput): Promise<RadarEditorialPitch> {
    const current = this.pitches.get(input.pitchId);
    if (!current || current.version !== input.expectedVersion) {
      throw new Error('CONFLICT');
    }

    const now = new Date().toISOString();
    const updated: RadarEditorialPitch = {
      ...current,
      version: current.version + 1,
      title: input.title,
      slug: input.slug,
      summary: input.summary,
      topicSlug: input.topicSlug,
      bodyMarkdown: input.bodyMarkdown,
      evidences: [...input.evidences],
      editorialNotes: input.editorialNotes,
      contentId: input.contentId,
      contentSlug: input.contentId ? input.slug : current.contentSlug,
      contentStatus:
        input.nextStatus === 'PUBLISHED'
          ? 'PUBLISHED'
          : input.contentId
            ? (current.contentStatus ?? 'DRAFT')
            : null,
      status: input.nextStatus,
      humanReviewed: input.humanReviewed,
      reviewedByUserId: input.reviewedByUserId,
      reviewedAt: input.reviewedAt,
      publishedAt:
        input.nextStatus === 'PUBLISHED' ? (current.publishedAt ?? now) : current.publishedAt,
      updatedAt: now,
    };

    this.pitches.set(updated.id, updated);
    const list = this.audits.get(updated.id) ?? [];
    list.unshift({
      id: `rpa_${crypto.randomUUID()}`,
      pitchId: updated.id,
      actorUserId: input.actorUserId,
      actorName: input.actorName,
      action: input.auditAction,
      fromStatus: current.status,
      toStatus: updated.status,
      reason: input.reason,
      requestId: input.requestId,
      snapshotJson: input.snapshotJson,
      createdAt: now,
    });
    this.audits.set(updated.id, list);
    return updated;
  }

  async transitionPitch(input: TransitionPitchRecordInput): Promise<RadarEditorialPitch> {
    const current = this.pitches.get(input.pitchId);
    if (!current || current.version !== input.expectedVersion) {
      throw new Error('CONFLICT');
    }

    const now = new Date().toISOString();
    const updated: RadarEditorialPitch = {
      ...current,
      version: current.version + 1,
      status: input.toStatus,
      contentId: input.contentId !== undefined ? input.contentId : current.contentId,
      contentStatus:
        input.toStatus === 'WITHDRAWN' && current.contentId ? 'ARCHIVED' : current.contentStatus,
      humanReviewed: input.humanReviewed ?? current.humanReviewed,
      reviewedByUserId: input.reviewedByUserId ?? current.reviewedByUserId,
      reviewedAt: input.reviewedAt ?? current.reviewedAt,
      publishedAt: input.publishedAt ?? current.publishedAt,
      withdrawnAt: input.withdrawnAt ?? current.withdrawnAt,
      decisionReason: input.decisionReason,
      updatedAt: now,
    };

    this.pitches.set(updated.id, updated);
    const list = this.audits.get(updated.id) ?? [];
    list.unshift({
      id: `rpa_${crypto.randomUUID()}`,
      pitchId: updated.id,
      actorUserId: input.actorUserId,
      actorName: input.actorName,
      action: input.auditAction,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      reason: input.decisionReason,
      requestId: input.requestId,
      snapshotJson: input.snapshotJson,
      createdAt: now,
    });
    this.audits.set(updated.id, list);
    return updated;
  }
}
