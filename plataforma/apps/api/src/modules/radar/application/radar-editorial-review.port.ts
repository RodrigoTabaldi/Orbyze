import type {
  RadarEditorialPitch,
  RadarEditorialPitchStatus,
  RadarPitchAuditAction,
  RadarPitchAuditEvent,
  RadarPitchEvidence,
} from '../domain/radar-editorial-review.entity.js';

export const RADAR_EDITORIAL_REVIEW_REPOSITORY_TOKEN = Symbol('RADAR_EDITORIAL_REVIEW_REPOSITORY');
export const RADAR_EDITORIAL_CONTENT_PORT_TOKEN = Symbol('RADAR_EDITORIAL_CONTENT_PORT');

export interface ListRadarPitchesFilter {
  readonly status?: RadarEditorialPitchStatus;
  readonly sourceId?: string;
  readonly aiUsed?: boolean;
  readonly q?: string;
  readonly limit?: number;
}

export interface UpsertPitchDraftRecordInput {
  readonly pitchId: string;
  readonly expectedVersion: number;
  readonly title: string;
  readonly slug: string;
  readonly summary: string | null;
  readonly topicSlug: string | null;
  readonly bodyMarkdown: string;
  readonly evidences: readonly RadarPitchEvidence[];
  readonly editorialNotes: string | null;
  readonly contentId: string | null;
  readonly nextStatus: RadarEditorialPitchStatus;
  readonly humanReviewed: boolean;
  readonly reviewedByUserId: string | null;
  readonly reviewedAt: string | null;
  readonly actorUserId: string;
  readonly actorName: string;
  readonly auditAction: RadarPitchAuditAction;
  readonly reason: string | null;
  readonly requestId: string | null;
  readonly snapshotJson: Record<string, unknown>;
}

export interface TransitionPitchRecordInput {
  readonly pitchId: string;
  readonly expectedVersion: number;
  readonly fromStatus: RadarEditorialPitchStatus;
  readonly toStatus: RadarEditorialPitchStatus;
  readonly auditAction: RadarPitchAuditAction;
  readonly contentId?: string | null;
  readonly humanReviewed?: boolean;
  readonly reviewedByUserId?: string | null;
  readonly reviewedAt?: string | null;
  readonly publishedAt?: string | null;
  readonly withdrawnAt?: string | null;
  readonly decisionReason: string | null;
  readonly actorUserId: string;
  readonly actorName: string;
  readonly requestId: string | null;
  readonly snapshotJson: Record<string, unknown>;
}

export interface RadarEditorialReviewRepository {
  listPitches(filter: ListRadarPitchesFilter): Promise<RadarEditorialPitch[]>;
  findPitchByIdOrItemId(id: string): Promise<RadarEditorialPitch | null>;
  ensurePitchForCollectedItem(
    collectedItemId: string,
    actorUserId: string,
    requestId: string | null,
  ): Promise<RadarEditorialPitch | null>;
  listAuditEvents(pitchId: string): Promise<RadarPitchAuditEvent[]>;
  savePitchDraft(input: UpsertPitchDraftRecordInput): Promise<RadarEditorialPitch>;
  transitionPitch(input: TransitionPitchRecordInput): Promise<RadarEditorialPitch>;
}

export interface RadarEditorialContentActor {
  readonly id: string;
  readonly displayName: string;
}

export interface RadarLinkedContentState {
  readonly contentId: string;
  readonly slug: string;
  readonly status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  readonly currentVersion: number;
  readonly draftRevisionId: string | null;
  readonly publishedRevisionId: string | null;
  readonly workingState: 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED' | null;
}

export interface RadarEditorialContentPort {
  getContentState(contentId: string): Promise<RadarLinkedContentState | null>;
  upsertArticleDraft(input: {
    readonly existingContentId: string | null;
    readonly slug: string;
    readonly title: string;
    readonly summary: string | null;
    readonly topicSlug: string | null;
    readonly bodyMarkdown: string;
    readonly sources: readonly RadarPitchEvidence[];
    readonly actor: RadarEditorialContentActor;
    readonly comment: string | null;
  }): Promise<RadarLinkedContentState>;
  publishArticle(input: {
    readonly existingContentId: string | null;
    readonly slug: string;
    readonly title: string;
    readonly summary: string | null;
    readonly topicSlug: string | null;
    readonly bodyMarkdown: string;
    readonly sources: readonly RadarPitchEvidence[];
    readonly actor: RadarEditorialContentActor;
    readonly comment: string | null;
  }): Promise<{ contentId: string; slug: string; version: number; eventId: string }>;
  archiveArticle(input: {
    readonly contentId: string;
    readonly reason: string;
    readonly actor: RadarEditorialContentActor;
  }): Promise<{ contentId: string; slug: string; eventId: string }>;
}
