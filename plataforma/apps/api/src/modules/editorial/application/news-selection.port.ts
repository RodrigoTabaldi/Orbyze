import type {
  ComputedNewsSelection,
  NewsEditorialOverrideInput,
  NewsOverrideActionType,
  NewsSelectionCandidate,
  NewsSelectionScoreBreakdown,
} from '../domain/news-selection.js';

export const NEWS_SELECTION_REPOSITORY_TOKEN = Symbol('NEWS_SELECTION_REPOSITORY_TOKEN');

export interface PublicNewsSelectionItem {
  readonly contentId: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
  readonly topic: string | null;
  readonly readingMinutes: number | null;
  readonly publishedAt: string;
  readonly eventDate: string | null;
  readonly reviewedAt: string | null;
  readonly selectionRank: number;
  readonly homeRank: number | null;
  readonly pinned: boolean;
  readonly scoreTotal: number;
  readonly sourceLabel: string;
  readonly sourceUrl: string | null;
  readonly organization: string;
  readonly imageUrl: string | null;
  readonly imageAlt: string | null;
  readonly imageAuthorized: boolean;
  readonly aiAssisted: boolean;
  readonly humanReviewed: boolean;
}

export interface ActiveNewsSelectionView {
  readonly snapshotId: string;
  readonly version: number;
  readonly ruleVersion: string;
  readonly refreshIntervalMinutes: number;
  readonly generatedAt: string;
  readonly activatedAt: string;
  readonly eligibleCount: number;
  readonly selectedCount: number;
  readonly homeCount: number;
  readonly items: PublicNewsSelectionItem[];
}

export interface NewsSelectionOverrideRecord {
  readonly id: string;
  readonly contentId: string;
  readonly action: NewsOverrideActionType;
  readonly position: number | null;
  readonly reason: string;
  readonly actorUserId: string | null;
  readonly active: boolean;
  readonly expiresAt: string | null;
  readonly updatedAt: string;
}

export interface NewsSelectionAuditRecord {
  readonly id: string;
  readonly snapshotId: string | null;
  readonly contentId: string | null;
  readonly actorUserId: string | null;
  readonly action: string;
  readonly reason: string | null;
  readonly metadata: Record<string, unknown>;
  readonly createdAt: string;
}

export interface NewsSelectionStatusView {
  readonly activeSnapshot: {
    readonly id: string;
    readonly version: number;
    readonly ruleVersion: string;
    readonly refreshIntervalMinutes: number;
    readonly eligibleCount: number;
    readonly selectedCount: number;
    readonly homeCount: number;
    readonly generatedAt: string;
    readonly activatedAt: string;
  } | null;
  readonly lastFailure: {
    readonly id: string;
    readonly version: number;
    readonly errorMessage: string | null;
    readonly generatedAt: string;
  } | null;
  readonly activeOverrides: NewsSelectionOverrideRecord[];
  readonly recentAuditEvents: NewsSelectionAuditRecord[];
}

export interface NewsSelectionRepository {
  loadPublishedNewsCandidates(): Promise<NewsSelectionCandidate[]>;
  loadActiveOverrides(now?: Date): Promise<NewsEditorialOverrideInput[]>;
  publishSelectionSnapshotAtomically(input: {
    readonly computed: ComputedNewsSelection;
    readonly refreshIntervalMinutes: number;
    readonly generatedAt: Date;
    readonly actorUserId?: string | null;
    readonly reason?: string | null;
  }): Promise<ActiveNewsSelectionView>;
  recordSelectionFailure(input: {
    readonly ruleVersion: string;
    readonly refreshIntervalMinutes: number;
    readonly errorMessage: string;
    readonly generatedAt: Date;
  }): Promise<void>;
  getActiveSelection(): Promise<ActiveNewsSelectionView | null>;
  withdrawContentFromActiveSelection(input: {
    readonly contentId: string;
    readonly actorUserId?: string | null;
    readonly reason?: string | null;
  }): Promise<{ withdrawn: boolean; slug: string | null }>;
  upsertEditorialOverride(input: {
    readonly contentId: string;
    readonly action: NewsOverrideActionType;
    readonly position: number | null;
    readonly reason: string;
    readonly actorUserId: string;
    readonly expiresAt: Date | null;
  }): Promise<NewsSelectionOverrideRecord>;
  clearEditorialOverride(input: {
    readonly contentId: string;
    readonly actorUserId: string;
    readonly reason: string;
  }): Promise<boolean>;
  getSelectionStatus(): Promise<NewsSelectionStatusView>;
}

export type NewsScoreBreakdown = NewsSelectionScoreBreakdown;
