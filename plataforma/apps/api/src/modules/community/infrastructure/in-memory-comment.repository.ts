import crypto from 'node:crypto';
import { ApiDomainError } from '../../../common/api-error.js';
import type {
  CommunityRepository,
  CreateCommentOutcome,
  ModerateCommentOutcome,
  ResolveReportOutcome,
} from '../application/comment-repository.port.js';
import {
  encodeCommunityCursor,
  type DecodedTimeIdCursor,
} from '../application/community-cursor.js';
import {
  buildExcerpt,
  REPLIES_PREVIEW_LIMIT,
  sanitizePublicComment,
  type HubDiscussionSummary,
  type ModerationActionAuditRecord,
  type ModerationActionValue,
  type ModerationQueueItem,
  type ModerationReportStatus,
  type PublicCommentRecord,
  type PublicCommentStatus,
  type PublicCommentThread,
  type ReportReasonValue,
} from '../domain/discussion.entity.js';

export interface InMemoryArticleEntry {
  id: string;
  slug: string;
  title: string;
  topic: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt: Date;
}

interface StoredComment {
  id: string;
  articleId: string;
  authorUserId: string;
  authorDisplayName: string;
  parentId: string | null;
  body: string;
  status: PublicCommentStatus;
  version: number;
  idempotencyKey: string | null;
  requestHash: string | null;
  editedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredReport {
  id: string;
  commentId: string;
  reporterUserId: string;
  reporterDisplayName: string;
  reason: ReportReasonValue;
  details: string | null;
  commentVersion: number;
  status: ModerationReportStatus;
  createdAt: Date;
  resolvedAt: Date | null;
}

interface StoredModerationAction {
  id: string;
  commentId: string;
  reportId: string | null;
  moderatorUserId: string;
  moderatorDisplayName: string;
  action: ModerationActionValue;
  reason: string;
  previousStatus: PublicCommentStatus;
  newStatus: PublicCommentStatus;
  targetVersion: number;
  newVersion: number;
  requestId: string | null;
  createdAt: Date;
}

const DEFAULT_IN_MEMORY_ARTICLES: readonly InMemoryArticleEntry[] = [
  {
    id: 'cnt_art_01J0000000000000000000003',
    slug: 'como-conferir-uma-ata-com-ia',
    title: 'Como conferir uma ata resumida por IA sem inventar prazos',
    topic: 'trabalho',
    status: 'PUBLISHED',
    publishedAt: new Date('2026-01-12T12:00:00.000Z'),
  },
  {
    id: 'cnt_art_01J0000000000000000000002',
    slug: 'o-que-muda-com-busca-por-fontes',
    title: 'O que muda quando o assistente busca fontes antes de responder',
    topic: 'estudos',
    status: 'PUBLISHED',
    publishedAt: new Date('2026-01-11T12:00:00.000Z'),
  },
  {
    id: 'cnt_art_01J0000000000000000000001',
    slug: 'quando-consultar-um-manual-com-rag',
    title: 'Quando usar um assistente com consulta a manuais técnicos',
    topic: 'desenvolvimento',
    status: 'PUBLISHED',
    publishedAt: new Date('2026-01-10T12:00:00.000Z'),
  },
  {
    id: 'cnt_art_draft_01J0000000000000000004',
    slug: 'rascunho-demo-checklist-modelos-locais',
    title: 'Rascunho demo: checklist para testar modelos locais no notebook',
    topic: 'trabalho',
    status: 'DRAFT',
    publishedAt: new Date('2026-01-13T12:00:00.000Z'),
  },
];

export class InMemoryCommunityRepository implements CommunityRepository {
  private readonly articles = new Map<string, InMemoryArticleEntry>();
  private readonly comments: StoredComment[] = [];
  private readonly reports: StoredReport[] = [];
  private readonly moderationActions: StoredModerationAction[] = [];
  private readonly userNames = new Map<string, string>();
  private clockSeq = 0;

  constructor(articles: readonly InMemoryArticleEntry[] = DEFAULT_IN_MEMORY_ARTICLES) {
    for (const art of articles) {
      this.articles.set(art.id, { ...art });
    }
  }

  registerUserDisplayName(userId: string, displayName: string): void {
    this.userNames.set(userId, displayName);
  }

  archiveArticleBySlug(slug: string): void {
    for (const article of this.articles.values()) {
      if (article.slug === slug) {
        article.status = 'ARCHIVED';
      }
    }
  }

  private nextTimestamp(): Date {
    this.clockSeq += 1;
    return new Date(Date.now() + this.clockSeq);
  }

  private findPublishedArticle(idOrSlug: string): InMemoryArticleEntry | null {
    const key = idOrSlug.trim();
    for (const art of this.articles.values()) {
      if ((art.id === key || art.slug === key) && art.status === 'PUBLISHED') {
        return art;
      }
    }
    return null;
  }

  private buildThread(root: StoredComment): PublicCommentThread {
    const replies = this.comments
      .filter((c) => c.parentId === root.id && c.status === 'VISIBLE')
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
    const preview = replies.slice(0, REPLIES_PREVIEW_LIMIT).map((r) => sanitizePublicComment(r));
    const hasMoreReplies = replies.length > REPLIES_PREVIEW_LIMIT;
    const lastPreview = preview[preview.length - 1];
    return {
      ...sanitizePublicComment(root),
      repliesPreview: preview,
      replyCount: replies.length,
      hasMoreReplies,
      nextRepliesCursor:
        hasMoreReplies && lastPreview
          ? encodeCommunityCursor({
              scope: 'replies',
              timestamp: new Date(lastPreview.createdAt),
              id: lastPreview.id,
            })
          : null,
    };
  }

  async listHubDiscussions(query: {
    readonly limit: number;
    readonly after?: DecodedTimeIdCursor;
  }): Promise<{
    readonly items: readonly HubDiscussionSummary[];
    readonly nextCursor: string | null;
  }> {
    const summaries: Array<HubDiscussionSummary & { _ts: number }> = [];

    for (const article of this.articles.values()) {
      if (article.status !== 'PUBLISHED') {
        continue;
      }
      const visible = this.comments
        .filter((c) => c.articleId === article.id && c.status === 'VISIBLE')
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));
      const latest = visible[0] ?? null;
      const lastActivity = latest ? latest.createdAt : article.publishedAt;
      summaries.push({
        articleId: article.id,
        articleSlug: article.slug,
        articleTitle: article.title,
        topic: article.topic,
        publishedAt: article.publishedAt.toISOString(),
        visibleCommentCount: visible.length,
        lastActivityAt: lastActivity.toISOString(),
        latestComment: latest
          ? {
              id: latest.id,
              bodyPreview: buildExcerpt(latest.body),
              authorDisplayName: latest.authorDisplayName,
              createdAt: latest.createdAt.toISOString(),
            }
          : null,
        _ts: lastActivity.getTime(),
      });
    }

    summaries.sort((a, b) => b._ts - a._ts || b.articleId.localeCompare(a.articleId));

    const filtered = query.after
      ? summaries.filter(
          (item) =>
            item._ts < query.after!.timestamp.getTime() ||
            (item._ts === query.after!.timestamp.getTime() && item.articleId < query.after!.id),
        )
      : summaries;

    const slice = filtered.slice(0, query.limit);
    const hasMore = filtered.length > query.limit;
    const last = slice[slice.length - 1];

    return {
      items: slice.map(({ _ts: _discard, ...item }) => {
        void _discard;
        return item;
      }),
      nextCursor:
        hasMore && last
          ? encodeCommunityCursor({
              scope: 'hub',
              timestamp: new Date(last.lastActivityAt),
              id: last.articleId,
            })
          : null,
    };
  }

  async listArticleComments(query: {
    readonly articleIdOrSlug: string;
    readonly limit: number;
    readonly after?: DecodedTimeIdCursor;
  }): Promise<{
    readonly articleId: string;
    readonly articleSlug: string;
    readonly visibleCount: number;
    readonly threads: readonly PublicCommentThread[];
    readonly nextCursor: string | null;
  } | null> {
    const article = this.findPublishedArticle(query.articleIdOrSlug);
    if (!article) {
      return null;
    }

    const visibleCount = this.comments.filter(
      (c) => c.articleId === article.id && c.status === 'VISIBLE',
    ).length;

    const roots = this.comments
      .filter((c) => {
        if (c.articleId !== article.id || c.parentId !== null) {
          return false;
        }
        if (c.status === 'VISIBLE') {
          return true;
        }
        return this.comments.some((r) => r.parentId === c.id && r.status === 'VISIBLE');
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));

    const filtered = query.after
      ? roots.filter(
          (r) =>
            r.createdAt.getTime() < query.after!.timestamp.getTime() ||
            (r.createdAt.getTime() === query.after!.timestamp.getTime() && r.id < query.after!.id),
        )
      : roots;

    const slice = filtered.slice(0, query.limit);
    const hasMore = filtered.length > query.limit;
    const last = slice[slice.length - 1];

    return {
      articleId: article.id,
      articleSlug: article.slug,
      visibleCount,
      threads: slice.map((r) => this.buildThread(r)),
      nextCursor:
        hasMore && last
          ? encodeCommunityCursor({
              scope: 'roots',
              timestamp: last.createdAt,
              id: last.id,
            })
          : null,
    };
  }

  async listCommentReplies(query: {
    readonly commentId: string;
    readonly limit: number;
    readonly after?: DecodedTimeIdCursor;
  }): Promise<{
    readonly parentCommentId: string;
    readonly articleId: string;
    readonly items: readonly PublicCommentRecord[];
    readonly nextCursor: string | null;
  } | null> {
    const parent = this.comments.find((c) => c.id === query.commentId && c.parentId === null);
    if (!parent || !this.findPublishedArticle(parent.articleId)) {
      return null;
    }

    const replies = this.comments
      .filter((c) => c.parentId === parent.id && c.status === 'VISIBLE')
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));

    const filtered = query.after
      ? replies.filter(
          (r) =>
            r.createdAt.getTime() > query.after!.timestamp.getTime() ||
            (r.createdAt.getTime() === query.after!.timestamp.getTime() && r.id > query.after!.id),
        )
      : replies;

    const slice = filtered.slice(0, query.limit);
    const hasMore = filtered.length > query.limit;
    const last = slice[slice.length - 1];

    return {
      parentCommentId: parent.id,
      articleId: parent.articleId,
      items: slice.map((r) => sanitizePublicComment(r)),
      nextCursor:
        hasMore && last
          ? encodeCommunityCursor({
              scope: 'replies',
              timestamp: last.createdAt,
              id: last.id,
            })
          : null,
    };
  }

  async getPublicCommentThread(commentId: string): Promise<{
    readonly comment: PublicCommentRecord;
    readonly thread: PublicCommentThread;
  } | null> {
    const comment = this.comments.find((c) => c.id === commentId);
    if (!comment || !this.findPublishedArticle(comment.articleId)) {
      return null;
    }
    if (comment.parentId === null) {
      return {
        comment: sanitizePublicComment(comment),
        thread: this.buildThread(comment),
      };
    }
    if (comment.status !== 'VISIBLE') {
      return null;
    }
    const root = this.comments.find((c) => c.id === comment.parentId);
    if (!root) {
      return null;
    }
    return {
      comment: sanitizePublicComment(comment),
      thread: this.buildThread(root),
    };
  }

  async findIdempotentComment(input: {
    readonly authorUserId: string;
    readonly idempotencyKey: string;
    readonly requestHash: string;
  }) {
    const existing = this.comments.find(
      (c) => c.authorUserId === input.authorUserId && c.idempotencyKey === input.idempotencyKey,
    );
    if (!existing) {
      return { kind: 'not_found' as const };
    }
    if (existing.requestHash !== input.requestHash) {
      return { kind: 'conflict' as const };
    }
    return { kind: 'match' as const, comment: sanitizePublicComment(existing) };
  }

  async assertCommentTargetValid(input: {
    readonly articleIdOrSlug: string;
    readonly parentId: string | null;
  }): Promise<{ readonly articleId: string }> {
    const article = this.findPublishedArticle(input.articleIdOrSlug);
    if (!article) {
      throw new ApiDomainError({
        code: 'ARTICLE_NOT_FOUND',
        message: 'Artigo não encontrado ou indisponível para comentários.',
        statusCode: 404,
      });
    }

    if (input.parentId) {
      const parent = this.comments.find((c) => c.id === input.parentId);
      if (!parent || parent.articleId !== article.id) {
        throw new ApiDomainError({
          code: 'PARENT_COMMENT_INVALID',
          message: 'O comentário pai não pertence a este artigo publicado.',
          statusCode: 422,
        });
      }
      if (parent.parentId !== null) {
        throw new ApiDomainError({
          code: 'REPLY_TO_REPLY_NOT_ALLOWED',
          message:
            'O Hub permite apenas respostas de um nível diretamente ao comentário principal.',
          statusCode: 422,
        });
      }
      if (parent.status !== 'VISIBLE') {
        throw new ApiDomainError({
          code: 'COMMENT_HIDDEN',
          message: 'Não é possível responder a um comentário oculto pela moderação.',
          statusCode: 409,
        });
      }
    }

    return { articleId: article.id };
  }

  async createComment(input: {
    readonly articleIdOrSlug: string;
    readonly authorUserId: string;
    readonly authorDisplayName: string;
    readonly parentId: string | null;
    readonly body: string;
    readonly idempotencyKey: string | null;
    readonly requestHash: string | null;
  }): Promise<CreateCommentOutcome> {
    const { articleId } = await this.assertCommentTargetValid({
      articleIdOrSlug: input.articleIdOrSlug,
      parentId: input.parentId,
    });

    this.userNames.set(input.authorUserId, input.authorDisplayName);
    const now = this.nextTimestamp();
    const record: StoredComment = {
      id: `cmt_${crypto.randomUUID().replace(/-/g, '')}`,
      articleId,
      authorUserId: input.authorUserId,
      authorDisplayName: input.authorDisplayName,
      parentId: input.parentId,
      body: input.body,
      status: 'VISIBLE',
      version: 1,
      idempotencyKey: input.idempotencyKey,
      requestHash: input.requestHash,
      editedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.comments.push(record);
    return {
      created: true,
      comment: sanitizePublicComment(record),
    };
  }

  async editComment(input: {
    readonly commentId: string;
    readonly actorUserId: string;
    readonly body: string;
  }): Promise<PublicCommentRecord> {
    const found = this.comments.find((c) => c.id === input.commentId);
    if (!found || !this.findPublishedArticle(found.articleId)) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }
    if (found.authorUserId !== input.actorUserId) {
      throw new ApiDomainError({
        code: 'FORBIDDEN',
        message: 'Apenas quem escreveu o comentário pode editá-lo.',
        statusCode: 403,
      });
    }
    if (found.status !== 'VISIBLE') {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_EDITABLE',
        message: 'Comentários ocultos pela moderação não podem ser editados.',
        statusCode: 409,
      });
    }
    const now = this.nextTimestamp();
    found.body = input.body;
    found.version += 1;
    found.editedAt = now;
    found.updatedAt = now;
    return sanitizePublicComment(found);
  }

  async reportComment(input: {
    readonly commentId: string;
    readonly reporterUserId: string;
    readonly reason: ReportReasonValue;
    readonly details: string | null;
  }) {
    const comment = this.comments.find((c) => c.id === input.commentId);
    if (!comment || !this.findPublishedArticle(comment.articleId)) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }
    if (comment.status !== 'VISIBLE') {
      throw new ApiDomainError({
        code: 'COMMENT_ALREADY_HIDDEN',
        message: 'Este comentário já foi ocultado pela moderação.',
        statusCode: 409,
      });
    }
    const duplicateOpen = this.reports.find(
      (r) =>
        r.commentId === comment.id &&
        r.reporterUserId === input.reporterUserId &&
        r.status === 'OPEN',
    );
    if (duplicateOpen) {
      throw new ApiDomainError({
        code: 'REPORT_ALREADY_OPEN',
        message: 'Você já possui uma denúncia em aberto para este comentário.',
        statusCode: 409,
      });
    }

    const createdAt = this.nextTimestamp();
    const report: StoredReport = {
      id: `rep_${crypto.randomUUID().replace(/-/g, '')}`,
      commentId: comment.id,
      reporterUserId: input.reporterUserId,
      reporterDisplayName: this.userNames.get(input.reporterUserId) ?? 'Membro Orbyze',
      reason: input.reason,
      details: input.details,
      commentVersion: comment.version,
      status: 'OPEN',
      createdAt,
      resolvedAt: null,
    };
    this.reports.push(report);

    return {
      id: report.id,
      commentId: report.commentId,
      reason: report.reason,
      status: report.status,
      commentVersion: report.commentVersion,
      createdAt: report.createdAt.toISOString(),
    };
  }

  async listModerationQueue(query: {
    readonly status: 'OPEN' | 'ALL';
    readonly limit: number;
  }): Promise<readonly ModerationQueueItem[]> {
    const filtered = this.reports
      .filter((r) => (query.status === 'OPEN' ? r.status === 'OPEN' : true))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
      .slice(0, query.limit);

    return filtered.map((report) => {
      const comment = this.comments.find((c) => c.id === report.commentId)!;
      const article = this.articles.get(comment.articleId)!;
      const lastAction =
        this.moderationActions
          .filter((a) => a.commentId === comment.id)
          .sort(
            (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id),
          )[0] ?? null;

      return {
        id: report.id,
        commentId: comment.id,
        reason: report.reason,
        details: report.details,
        status: report.status,
        commentVersion: report.commentVersion,
        currentCommentVersion: comment.version,
        commentStatus: comment.status,
        commentBodyExcerpt: buildExcerpt(comment.body, 300),
        commentAuthorDisplayName: comment.authorDisplayName,
        articleId: article.id,
        articleSlug: article.slug,
        articleTitle: article.title,
        openReportCount: this.reports.filter(
          (r) => r.commentId === comment.id && r.status === 'OPEN',
        ).length,
        reporterUserId: report.reporterUserId,
        reporterDisplayName: report.reporterDisplayName,
        lastModerationAction: lastAction
          ? {
              id: lastAction.id,
              action: lastAction.action,
              reason: lastAction.reason,
              moderatorDisplayName: lastAction.moderatorDisplayName,
              createdAt: lastAction.createdAt.toISOString(),
            }
          : null,
        createdAt: report.createdAt.toISOString(),
        resolvedAt: report.resolvedAt ? report.resolvedAt.toISOString() : null,
      };
    });
  }

  private applyModerationDecision(params: {
    readonly comment: StoredComment;
    readonly reportId: string | null;
    readonly moderatorUserId: string;
    readonly action: ModerationActionValue;
    readonly reason: string;
    readonly version: number;
    readonly requestId: string | null;
  }): {
    readonly closedReportCount: number;
    readonly moderationAction: ModerationActionAuditRecord;
  } {
    const { comment, action, version } = params;
    if (comment.version !== version) {
      throw new ApiDomainError({
        code: 'COMMENT_VERSION_CONFLICT',
        message:
          'Este comentário recebeu outra decisão ou edição recente. Atualize a fila antes de decidir.',
        statusCode: 409,
        currentVersion: comment.version,
      });
    }

    let nextStatus: PublicCommentStatus;
    if (action === 'hide') {
      if (comment.status !== 'VISIBLE') {
        throw new ApiDomainError({
          code: 'INVALID_MODERATION_TRANSITION',
          message: 'Este comentário já se encontra oculto.',
          statusCode: 409,
          currentVersion: comment.version,
        });
      }
      nextStatus = 'HIDDEN';
    } else if (action === 'restore') {
      if (comment.status === 'VISIBLE') {
        throw new ApiDomainError({
          code: 'INVALID_MODERATION_TRANSITION',
          message: 'Apenas comentários ocultos podem ser restaurados.',
          statusCode: 409,
          currentVersion: comment.version,
        });
      }
      nextStatus = 'VISIBLE';
    } else {
      if (comment.status !== 'VISIBLE') {
        throw new ApiDomainError({
          code: 'INVALID_MODERATION_TRANSITION',
          message:
            'Para reexibir um comentário oculto, use a ação restaurar com nova justificativa.',
          statusCode: 409,
          currentVersion: comment.version,
        });
      }
      nextStatus = 'VISIBLE';
    }

    const previousStatus = comment.status;
    const now = this.nextTimestamp();
    comment.status = nextStatus;
    comment.version += 1;
    comment.updatedAt = now;

    const reportResolutionStatus: ModerationReportStatus =
      action === 'hide' ? 'ACTIONED' : 'DISMISSED';
    let closedReportCount = 0;
    for (const rep of this.reports) {
      if (rep.commentId === comment.id && rep.status === 'OPEN' && rep.commentVersion <= version) {
        rep.status = reportResolutionStatus;
        rep.resolvedAt = now;
        closedReportCount += 1;
      }
    }

    const actionRecord: StoredModerationAction = {
      id: `mod_${crypto.randomUUID().replace(/-/g, '')}`,
      commentId: comment.id,
      reportId: params.reportId,
      moderatorUserId: params.moderatorUserId,
      moderatorDisplayName: this.userNames.get(params.moderatorUserId) ?? 'Moderação Orbyze',
      action,
      reason: params.reason,
      previousStatus,
      newStatus: nextStatus,
      targetVersion: version,
      newVersion: comment.version,
      requestId: params.requestId,
      createdAt: now,
    };
    this.moderationActions.push(actionRecord);

    return {
      closedReportCount,
      moderationAction: {
        ...actionRecord,
        createdAt: actionRecord.createdAt.toISOString(),
      },
    };
  }

  async resolveReport(input: {
    readonly reportId: string;
    readonly moderatorUserId: string;
    readonly action: ModerationActionValue;
    readonly reason: string;
    readonly version: number;
    readonly requestId: string | null;
  }): Promise<ResolveReportOutcome> {
    const report = this.reports.find((r) => r.id === input.reportId);
    if (!report) {
      throw new ApiDomainError({
        code: 'REPORT_NOT_FOUND',
        message: 'Denúncia não encontrada.',
        statusCode: 404,
      });
    }
    const comment = this.comments.find((c) => c.id === report.commentId)!;
    if (report.status !== 'OPEN') {
      throw new ApiDomainError({
        code: 'REPORT_ALREADY_RESOLVED',
        message: 'Esta denúncia já foi decidida por outro moderador. Atualize a fila.',
        statusCode: 409,
        currentVersion: comment.version,
      });
    }

    const { closedReportCount, moderationAction } = this.applyModerationDecision({
      comment,
      reportId: report.id,
      moderatorUserId: input.moderatorUserId,
      action: input.action,
      reason: input.reason,
      version: input.version,
      requestId: input.requestId,
    });

    return {
      reportId: report.id,
      commentId: comment.id,
      status: report.status,
      commentStatus: comment.status,
      commentVersion: comment.version,
      closedReportCount,
      moderationAction,
    };
  }

  async moderateComment(input: {
    readonly commentId: string;
    readonly moderatorUserId: string;
    readonly action: ModerationActionValue;
    readonly reason: string;
    readonly version: number;
    readonly requestId: string | null;
  }): Promise<ModerateCommentOutcome> {
    const comment = this.comments.find((c) => c.id === input.commentId);
    if (!comment) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }

    const { closedReportCount, moderationAction } = this.applyModerationDecision({
      comment,
      reportId: null,
      moderatorUserId: input.moderatorUserId,
      action: input.action,
      reason: input.reason,
      version: input.version,
      requestId: input.requestId,
    });

    return {
      commentId: comment.id,
      commentStatus: comment.status,
      commentVersion: comment.version,
      closedReportCount,
      moderationAction,
    };
  }

  async listModerationActions(query: {
    readonly commentId?: string;
    readonly limit: number;
  }): Promise<readonly ModerationActionAuditRecord[]> {
    return this.moderationActions
      .filter((a) => (query.commentId ? a.commentId === query.commentId : true))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
      .slice(0, query.limit)
      .map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      }));
  }
}
