import type {
  HubDiscussionSummary,
  ModerationActionAuditRecord,
  ModerationActionValue,
  ModerationQueueItem,
  ModerationReportStatus,
  PublicCommentRecord,
  PublicCommentThread,
  ReportReasonValue,
} from '../domain/discussion.entity.js';
import type { DecodedTimeIdCursor } from './community-cursor.js';

export const COMMUNITY_REPOSITORY_TOKEN = Symbol('COMMUNITY_REPOSITORY_TOKEN');

export interface CreateCommentOutcome {
  readonly created: boolean;
  readonly comment: PublicCommentRecord;
}

export interface ResolveReportOutcome {
  readonly reportId: string;
  readonly commentId: string;
  readonly status: ModerationReportStatus;
  readonly commentStatus: 'VISIBLE' | 'HIDDEN' | 'REMOVED';
  readonly commentVersion: number;
  readonly closedReportCount: number;
  readonly moderationAction: ModerationActionAuditRecord;
}

export interface ModerateCommentOutcome {
  readonly commentId: string;
  readonly commentStatus: 'VISIBLE' | 'HIDDEN' | 'REMOVED';
  readonly commentVersion: number;
  readonly closedReportCount: number;
  readonly moderationAction: ModerationActionAuditRecord;
}

export interface CommunityRepository {
  listHubDiscussions(query: {
    readonly limit: number;
    readonly after?: DecodedTimeIdCursor;
  }): Promise<{
    readonly items: readonly HubDiscussionSummary[];
    readonly nextCursor: string | null;
  }>;

  listArticleComments(query: {
    readonly articleIdOrSlug: string;
    readonly limit: number;
    readonly after?: DecodedTimeIdCursor;
  }): Promise<{
    readonly articleId: string;
    readonly articleSlug: string;
    readonly visibleCount: number;
    readonly threads: readonly PublicCommentThread[];
    readonly nextCursor: string | null;
  } | null>;

  listCommentReplies(query: {
    readonly commentId: string;
    readonly limit: number;
    readonly after?: DecodedTimeIdCursor;
  }): Promise<{
    readonly parentCommentId: string;
    readonly articleId: string;
    readonly items: readonly PublicCommentRecord[];
    readonly nextCursor: string | null;
  } | null>;

  getPublicCommentThread(commentId: string): Promise<{
    readonly comment: PublicCommentRecord;
    readonly thread: PublicCommentThread;
  } | null>;

  findIdempotentComment(input: {
    readonly authorUserId: string;
    readonly idempotencyKey: string;
    readonly requestHash: string;
  }): Promise<
    | { readonly kind: 'not_found' }
    | { readonly kind: 'conflict' }
    | { readonly kind: 'match'; readonly comment: PublicCommentRecord }
  >;

  assertCommentTargetValid(input: {
    readonly articleIdOrSlug: string;
    readonly parentId: string | null;
  }): Promise<{ readonly articleId: string }>;

  createComment(input: {
    readonly articleIdOrSlug: string;
    readonly authorUserId: string;
    readonly authorDisplayName: string;
    readonly parentId: string | null;
    readonly body: string;
    readonly idempotencyKey: string | null;
    readonly requestHash: string | null;
  }): Promise<CreateCommentOutcome>;

  editComment(input: {
    readonly commentId: string;
    readonly actorUserId: string;
    readonly body: string;
  }): Promise<PublicCommentRecord>;

  reportComment(input: {
    readonly commentId: string;
    readonly reporterUserId: string;
    readonly reason: ReportReasonValue;
    readonly details: string | null;
  }): Promise<{
    readonly id: string;
    readonly commentId: string;
    readonly reason: ReportReasonValue;
    readonly status: ModerationReportStatus;
    readonly commentVersion: number;
    readonly createdAt: string;
  }>;

  listModerationQueue(query: {
    readonly status: 'OPEN' | 'ALL';
    readonly limit: number;
  }): Promise<readonly ModerationQueueItem[]>;

  resolveReport(input: {
    readonly reportId: string;
    readonly moderatorUserId: string;
    readonly action: ModerationActionValue;
    readonly reason: string;
    readonly version: number;
    readonly requestId: string | null;
  }): Promise<ResolveReportOutcome>;

  moderateComment(input: {
    readonly commentId: string;
    readonly moderatorUserId: string;
    readonly action: ModerationActionValue;
    readonly reason: string;
    readonly version: number;
    readonly requestId: string | null;
  }): Promise<ModerateCommentOutcome>;

  listModerationActions(query: {
    readonly commentId?: string;
    readonly limit: number;
  }): Promise<readonly ModerationActionAuditRecord[]>;
}
