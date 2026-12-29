import crypto from 'node:crypto';
import type {
  ComputedNewsSelection,
  NewsEditorialOverrideInput,
  NewsOverrideActionType,
  NewsSelectionCandidate,
} from '../domain/news-selection.js';
import type {
  ActiveNewsSelectionView,
  NewsSelectionAuditRecord,
  NewsSelectionOverrideRecord,
  NewsSelectionRepository,
  NewsSelectionStatusView,
  PublicNewsSelectionItem,
} from '../application/news-selection.port.js';

export class InMemoryNewsSelectionRepository implements NewsSelectionRepository {
  private candidates: NewsSelectionCandidate[] = [];
  private overrides = new Map<string, NewsSelectionOverrideRecord>();
  private activeSnapshot: ActiveNewsSelectionView | null = null;
  private nextVersion = 1;
  private lastFailure: NewsSelectionStatusView['lastFailure'] = null;
  private auditEvents: NewsSelectionAuditRecord[] = [];
  public failNextPublish = false;

  seedCandidates(items: NewsSelectionCandidate[]): void {
    this.candidates = [...items];
  }

  updateCandidateStatus(contentId: string, status: string): void {
    this.candidates = this.candidates.map((item) =>
      item.contentId === contentId ? { ...item, status } : item,
    );
  }

  async loadPublishedNewsCandidates(): Promise<NewsSelectionCandidate[]> {
    return this.candidates.filter((item) => item.kind === 'ARTICLE' && item.status === 'PUBLISHED');
  }

  async loadActiveOverrides(now: Date = new Date()): Promise<NewsEditorialOverrideInput[]> {
    const result: NewsEditorialOverrideInput[] = [];
    for (const record of this.overrides.values()) {
      if (!record.active) continue;
      if (record.expiresAt && Date.parse(record.expiresAt) <= now.getTime()) continue;
      result.push({
        contentId: record.contentId,
        action: record.action,
        position: record.position,
        reason: record.reason,
        actorUserId: record.actorUserId,
        expiresAt: record.expiresAt ? new Date(record.expiresAt) : null,
      });
    }
    return result;
  }

  async publishSelectionSnapshotAtomically(input: {
    readonly computed: ComputedNewsSelection;
    readonly refreshIntervalMinutes: number;
    readonly generatedAt: Date;
    readonly actorUserId?: string | null;
    readonly reason?: string | null;
  }): Promise<ActiveNewsSelectionView> {
    if (this.failNextPublish) {
      this.failNextPublish = false;
      throw new Error('Falha simulada na publicação atômica da seleção.');
    }

    const version = this.nextVersion++;
    const snapshotId = `sel_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const nowIso = new Date().toISOString();

    const items: PublicNewsSelectionItem[] = input.computed.items.map((entry) => ({
      contentId: entry.contentId,
      slug: entry.slug,
      title: entry.title,
      summary: entry.summary,
      topic: entry.topic,
      readingMinutes: entry.readingMinutes,
      publishedAt: entry.publishedAt.toISOString(),
      eventDate: entry.eventDate ? entry.eventDate.toISOString() : null,
      reviewedAt: entry.reviewedAt ? entry.reviewedAt.toISOString() : null,
      selectionRank: entry.selectionRank,
      homeRank: entry.homeRank,
      pinned: entry.pinned,
      scoreTotal: entry.scoreTotal,
      sourceLabel: entry.sourceLabel,
      sourceUrl: entry.sourceUrl,
      organization: entry.organization,
      imageUrl: entry.imageUrl,
      imageAlt: entry.imageAlt,
      imageAuthorized: entry.imageAuthorized,
      aiAssisted: entry.aiAssisted,
      humanReviewed: entry.humanReviewed,
    }));

    const view: ActiveNewsSelectionView = {
      snapshotId,
      version,
      ruleVersion: input.computed.ruleVersion,
      refreshIntervalMinutes: input.refreshIntervalMinutes,
      generatedAt: input.generatedAt.toISOString(),
      activatedAt: nowIso,
      eligibleCount: input.computed.eligibleCount,
      selectedCount: input.computed.selectedCount,
      homeCount: input.computed.homeCount,
      items,
    };

    this.activeSnapshot = view;
    this.auditEvents.unshift({
      id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      snapshotId,
      contentId: null,
      actorUserId: input.actorUserId ?? null,
      action: 'SNAPSHOT_PUBLISHED',
      reason: input.reason ?? 'scheduled_refresh',
      metadata: {
        version,
        eligibleCount: view.eligibleCount,
        selectedCount: view.selectedCount,
        homeCount: view.homeCount,
      },
      createdAt: nowIso,
    });

    return view;
  }

  async recordSelectionFailure(input: {
    readonly ruleVersion: string;
    readonly refreshIntervalMinutes: number;
    readonly errorMessage: string;
    readonly generatedAt: Date;
  }): Promise<void> {
    const version = this.nextVersion++;
    const snapshotId = `sel_fail_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    this.lastFailure = {
      id: snapshotId,
      version,
      errorMessage: input.errorMessage,
      generatedAt: input.generatedAt.toISOString(),
    };
    this.auditEvents.unshift({
      id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      snapshotId,
      contentId: null,
      actorUserId: null,
      action: 'SNAPSHOT_FAILED',
      reason: input.errorMessage,
      metadata: { version, ruleVersion: input.ruleVersion },
      createdAt: new Date().toISOString(),
    });
  }

  async getActiveSelection(): Promise<ActiveNewsSelectionView | null> {
    if (!this.activeSnapshot) return null;
    const publishedIds = new Set(
      this.candidates
        .filter((c) => c.kind === 'ARTICLE' && c.status === 'PUBLISHED' && c.articleType === 'news')
        .map((c) => c.contentId),
    );
    // Defesa em profundidade: mesmo que algum item tenha mudado de status sem chamar withdraw,
    // nunca expor item não publicado.
    const safeItems = this.activeSnapshot.items.filter((item) => publishedIds.has(item.contentId));
    return {
      ...this.activeSnapshot,
      items: safeItems,
      selectedCount: safeItems.length,
      homeCount: safeItems.filter((item) => item.homeRank !== null).length,
    };
  }

  async withdrawContentFromActiveSelection(input: {
    readonly contentId: string;
    readonly actorUserId?: string | null;
    readonly reason?: string | null;
  }): Promise<{ withdrawn: boolean; slug: string | null }> {
    this.updateCandidateStatus(input.contentId, 'ARCHIVED');
    if (!this.activeSnapshot) {
      return { withdrawn: false, slug: null };
    }
    const target = this.activeSnapshot.items.find((item) => item.contentId === input.contentId);
    if (!target) {
      return { withdrawn: false, slug: null };
    }

    const remaining = this.activeSnapshot.items.filter(
      (item) => item.contentId !== input.contentId,
    );
    this.activeSnapshot = {
      ...this.activeSnapshot,
      items: remaining,
      selectedCount: remaining.length,
      homeCount: remaining.filter((item) => item.homeRank !== null).length,
    };
    this.auditEvents.unshift({
      id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      snapshotId: this.activeSnapshot.snapshotId,
      contentId: input.contentId,
      actorUserId: input.actorUserId ?? null,
      action: 'ITEM_WITHDRAWN',
      reason: input.reason ?? 'content_withdrawn',
      metadata: { slug: target.slug },
      createdAt: new Date().toISOString(),
    });
    return { withdrawn: true, slug: target.slug };
  }

  async upsertEditorialOverride(input: {
    readonly contentId: string;
    readonly action: NewsOverrideActionType;
    readonly position: number | null;
    readonly reason: string;
    readonly actorUserId: string;
    readonly expiresAt: Date | null;
  }): Promise<NewsSelectionOverrideRecord> {
    const existing = this.overrides.get(input.contentId);
    const nowIso = new Date().toISOString();
    const record: NewsSelectionOverrideRecord = {
      id: existing?.id ?? `ovr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      contentId: input.contentId,
      action: input.action,
      position: input.position,
      reason: input.reason,
      actorUserId: input.actorUserId,
      active: true,
      expiresAt: input.expiresAt ? input.expiresAt.toISOString() : null,
      updatedAt: nowIso,
    };
    this.overrides.set(input.contentId, record);
    this.auditEvents.unshift({
      id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      snapshotId: this.activeSnapshot?.snapshotId ?? null,
      contentId: input.contentId,
      actorUserId: input.actorUserId,
      action: 'OVERRIDE_SET',
      reason: input.reason,
      metadata: { action: input.action, position: input.position },
      createdAt: nowIso,
    });
    return record;
  }

  async clearEditorialOverride(input: {
    readonly contentId: string;
    readonly actorUserId: string;
    readonly reason: string;
  }): Promise<boolean> {
    const existing = this.overrides.get(input.contentId);
    if (!existing) return false;
    this.overrides.set(input.contentId, {
      ...existing,
      active: false,
      updatedAt: new Date().toISOString(),
    });
    this.auditEvents.unshift({
      id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      snapshotId: this.activeSnapshot?.snapshotId ?? null,
      contentId: input.contentId,
      actorUserId: input.actorUserId,
      action: 'OVERRIDE_CLEARED',
      reason: input.reason,
      metadata: {},
      createdAt: new Date().toISOString(),
    });
    return true;
  }

  async getSelectionStatus(): Promise<NewsSelectionStatusView> {
    return {
      activeSnapshot: this.activeSnapshot
        ? {
            id: this.activeSnapshot.snapshotId,
            version: this.activeSnapshot.version,
            ruleVersion: this.activeSnapshot.ruleVersion,
            refreshIntervalMinutes: this.activeSnapshot.refreshIntervalMinutes,
            eligibleCount: this.activeSnapshot.eligibleCount,
            selectedCount: this.activeSnapshot.selectedCount,
            homeCount: this.activeSnapshot.homeCount,
            generatedAt: this.activeSnapshot.generatedAt,
            activatedAt: this.activeSnapshot.activatedAt,
          }
        : null,
      lastFailure: this.lastFailure,
      activeOverrides: [...this.overrides.values()].filter((item) => item.active),
      recentAuditEvents: this.auditEvents.slice(0, 20),
    };
  }
}
