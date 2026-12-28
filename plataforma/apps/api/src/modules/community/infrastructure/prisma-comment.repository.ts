import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  CommentStatus,
  ContentKind,
  ContentStatus,
  ModerationActionType,
  Prisma,
  ReportReason,
  ReportStatus,
} from '@prisma/client';
import { ApiDomainError } from '../../../common/api-error.js';
import { PrismaService } from '../../../database/prisma.service.js';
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
  type PublicCommentThread,
  type ReportReasonValue,
} from '../domain/discussion.entity.js';

function isPrismaUniqueError(error: unknown): error is { code: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

function isPrismaSerializationError(error: unknown): error is { code: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2034'
  );
}

function toPrismaReportReason(reason: ReportReasonValue): ReportReason {
  switch (reason) {
    case 'spam':
      return ReportReason.SPAM;
    case 'offensive':
      return ReportReason.OFFENSIVE;
    case 'off_topic':
      return ReportReason.OFF_TOPIC;
    case 'misinformation':
      return ReportReason.MISINFORMATION;
    case 'other':
      return ReportReason.OTHER;
  }
}

function fromPrismaReportReason(reason: ReportReason): ReportReasonValue {
  switch (reason) {
    case ReportReason.SPAM:
      return 'spam';
    case ReportReason.OFFENSIVE:
      return 'offensive';
    case ReportReason.OFF_TOPIC:
      return 'off_topic';
    case ReportReason.MISINFORMATION:
      return 'misinformation';
    case ReportReason.OTHER:
      return 'other';
  }
}

function toPrismaModerationAction(action: ModerationActionValue): ModerationActionType {
  switch (action) {
    case 'keep':
      return ModerationActionType.KEEP;
    case 'hide':
      return ModerationActionType.HIDE;
    case 'restore':
      return ModerationActionType.RESTORE;
  }
}

function fromPrismaModerationAction(action: ModerationActionType): ModerationActionValue {
  switch (action) {
    case ModerationActionType.KEEP:
      return 'keep';
    case ModerationActionType.HIDE:
      return 'hide';
    case ModerationActionType.RESTORE:
      return 'restore';
  }
}

const PUBLIC_COMMENT_SELECT = {
  id: true,
  contentId: true,
  parentId: true,
  status: true,
  body: true,
  version: true,
  editedAt: true,
  createdAt: true,
  author: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.CommentSelect;

type CommentRowWithAuthor = Prisma.CommentGetPayload<{ select: typeof PUBLIC_COMMENT_SELECT }>;

function projectCommentRow(row: CommentRowWithAuthor): PublicCommentRecord {
  return sanitizePublicComment({
    id: row.id,
    articleId: row.contentId,
    parentId: row.parentId,
    status: row.status,
    body: row.body,
    version: row.version,
    authorUserId: row.author.id,
    authorDisplayName: row.author.name,
    editedAt: row.editedAt,
    createdAt: row.createdAt,
  });
}

@Injectable()
export class PrismaCommentRepository implements CommunityRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  private async findPublishedArticle(articleIdOrSlug: string) {
    const key = articleIdOrSlug.trim();
    return this.prisma.content.findFirst({
      where: {
        kind: ContentKind.ARTICLE,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
        publishedAt: { not: null },
        OR: [{ id: key }, { slug: key.toLowerCase() }],
      },
      select: {
        id: true,
        slug: true,
        publishedAt: true,
      },
    });
  }

  private async loadThreadForRoot(root: CommentRowWithAuthor): Promise<PublicCommentThread> {
    const visibleReplies = await this.prisma.comment.findMany({
      where: {
        parentId: root.id,
        status: CommentStatus.VISIBLE,
      },
      select: PUBLIC_COMMENT_SELECT,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: REPLIES_PREVIEW_LIMIT + 1,
    });

    const totalVisibleReplies = await this.prisma.comment.count({
      where: {
        parentId: root.id,
        status: CommentStatus.VISIBLE,
      },
    });

    const previewRows = visibleReplies.slice(0, REPLIES_PREVIEW_LIMIT);
    const hasMoreReplies = totalVisibleReplies > REPLIES_PREVIEW_LIMIT;
    const lastPreview = previewRows[previewRows.length - 1];

    return {
      ...projectCommentRow(root),
      repliesPreview: previewRows.map(projectCommentRow),
      replyCount: totalVisibleReplies,
      hasMoreReplies,
      nextRepliesCursor:
        hasMoreReplies && lastPreview
          ? encodeCommunityCursor({
              scope: 'replies',
              timestamp: lastPreview.createdAt,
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
    const publishedArticles = await this.prisma.content.findMany({
      where: {
        kind: ContentKind.ARTICLE,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
        publishedAt: { not: null },
      },
      select: {
        id: true,
        slug: true,
        publishedAt: true,
        topic: { select: { slug: true } },
        publishedRevision: { select: { title: true } },
      },
    });

    const summaries = await Promise.all(
      publishedArticles
        .filter((a) => a.publishedRevision !== null && a.publishedAt !== null)
        .map(async (article) => {
          const [visibleCount, latestVisible] = await Promise.all([
            this.prisma.comment.count({
              where: {
                contentId: article.id,
                status: CommentStatus.VISIBLE,
              },
            }),
            this.prisma.comment.findFirst({
              where: {
                contentId: article.id,
                status: CommentStatus.VISIBLE,
              },
              select: {
                id: true,
                body: true,
                createdAt: true,
                author: { select: { name: true } },
              },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            }),
          ]);

          const lastActivity = latestVisible ? latestVisible.createdAt : article.publishedAt!;
          return {
            articleId: article.id,
            articleSlug: article.slug,
            articleTitle: article.publishedRevision!.title,
            topic: article.topic?.slug ?? null,
            publishedAt: article.publishedAt!.toISOString(),
            visibleCommentCount: visibleCount,
            lastActivityAt: lastActivity.toISOString(),
            latestComment: latestVisible
              ? {
                  id: latestVisible.id,
                  bodyPreview: buildExcerpt(latestVisible.body),
                  authorDisplayName: latestVisible.author.name,
                  createdAt: latestVisible.createdAt.toISOString(),
                }
              : null,
            _ts: lastActivity.getTime(),
          };
        }),
    );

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
    const article = await this.findPublishedArticle(query.articleIdOrSlug);
    if (!article) {
      return null;
    }

    const [visibleCount, roots] = await Promise.all([
      this.prisma.comment.count({
        where: {
          contentId: article.id,
          status: CommentStatus.VISIBLE,
        },
      }),
      this.prisma.comment.findMany({
        where: {
          contentId: article.id,
          parentId: null,
          OR: [
            { status: CommentStatus.VISIBLE },
            {
              replies: {
                some: {
                  status: CommentStatus.VISIBLE,
                },
              },
            },
          ],
          ...(query.after
            ? {
                AND: [
                  {
                    OR: [
                      { createdAt: { lt: query.after.timestamp } },
                      {
                        createdAt: query.after.timestamp,
                        id: { lt: query.after.id },
                      },
                    ],
                  },
                ],
              }
            : {}),
        },
        select: PUBLIC_COMMENT_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: query.limit + 1,
      }),
    ]);

    const slice = roots.slice(0, query.limit);
    const hasMore = roots.length > query.limit;
    const last = slice[slice.length - 1];
    const threads = await Promise.all(slice.map((root) => this.loadThreadForRoot(root)));

    return {
      articleId: article.id,
      articleSlug: article.slug,
      visibleCount,
      threads,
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
    const parent = await this.prisma.comment.findFirst({
      where: {
        id: query.commentId,
        parentId: null,
        content: {
          kind: ContentKind.ARTICLE,
          status: ContentStatus.PUBLISHED,
          publishedRevisionId: { not: null },
        },
      },
      select: {
        id: true,
        contentId: true,
      },
    });
    if (!parent) {
      return null;
    }

    const replies = await this.prisma.comment.findMany({
      where: {
        parentId: parent.id,
        status: CommentStatus.VISIBLE,
        ...(query.after
          ? {
              OR: [
                { createdAt: { gt: query.after.timestamp } },
                {
                  createdAt: query.after.timestamp,
                  id: { gt: query.after.id },
                },
              ],
            }
          : {}),
      },
      select: PUBLIC_COMMENT_SELECT,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: query.limit + 1,
    });

    const slice = replies.slice(0, query.limit);
    const hasMore = replies.length > query.limit;
    const last = slice[slice.length - 1];

    return {
      parentCommentId: parent.id,
      articleId: parent.contentId,
      items: slice.map(projectCommentRow),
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
    const comment = await this.prisma.comment.findFirst({
      where: {
        id: commentId,
        content: {
          kind: ContentKind.ARTICLE,
          status: ContentStatus.PUBLISHED,
          publishedRevisionId: { not: null },
        },
      },
      select: PUBLIC_COMMENT_SELECT,
    });

    if (!comment) {
      return null;
    }

    if (comment.parentId === null) {
      return {
        comment: projectCommentRow(comment),
        thread: await this.loadThreadForRoot(comment),
      };
    }

    if (comment.status !== CommentStatus.VISIBLE) {
      return null;
    }

    const root = await this.prisma.comment.findUnique({
      where: { id: comment.parentId },
      select: PUBLIC_COMMENT_SELECT,
    });
    if (!root) {
      return null;
    }

    return {
      comment: projectCommentRow(comment),
      thread: await this.loadThreadForRoot(root),
    };
  }

  async findIdempotentComment(input: {
    readonly authorUserId: string;
    readonly idempotencyKey: string;
    readonly requestHash: string;
  }) {
    const existing = await this.prisma.comment.findFirst({
      where: {
        authorUserId: input.authorUserId,
        idempotencyKey: input.idempotencyKey,
      },
      select: {
        ...PUBLIC_COMMENT_SELECT,
        requestHash: true,
      },
    });
    if (!existing) {
      return { kind: 'not_found' as const };
    }
    if (existing.requestHash !== input.requestHash) {
      return { kind: 'conflict' as const };
    }
    return {
      kind: 'match' as const,
      comment: projectCommentRow(existing),
    };
  }

  async assertCommentTargetValid(input: {
    readonly articleIdOrSlug: string;
    readonly parentId: string | null;
  }): Promise<{ readonly articleId: string }> {
    const article = await this.findPublishedArticle(input.articleIdOrSlug);
    if (!article) {
      throw new ApiDomainError({
        code: 'ARTICLE_NOT_FOUND',
        message: 'Artigo não encontrado ou indisponível para comentários.',
        statusCode: 404,
      });
    }

    if (input.parentId) {
      const parent = await this.prisma.comment.findUnique({
        where: { id: input.parentId },
        select: {
          id: true,
          contentId: true,
          parentId: true,
          status: true,
        },
      });
      if (!parent || parent.contentId !== article.id) {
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
      if (parent.status !== CommentStatus.VISIBLE) {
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

    try {
      const created = await this.prisma.comment.create({
        data: {
          id: `cmt_${crypto.randomUUID().replace(/-/g, '')}`,
          contentId: articleId,
          authorUserId: input.authorUserId,
          parentId: input.parentId,
          body: input.body,
          status: CommentStatus.VISIBLE,
          version: 1,
          idempotencyKey: input.idempotencyKey,
          requestHash: input.requestHash,
        },
        select: PUBLIC_COMMENT_SELECT,
      });

      return {
        created: true,
        comment: projectCommentRow(created),
      };
    } catch (error) {
      if (isPrismaUniqueError(error) && input.idempotencyKey) {
        const existing = await this.findIdempotentComment({
          authorUserId: input.authorUserId,
          idempotencyKey: input.idempotencyKey,
          requestHash: input.requestHash ?? '',
        });
        if (existing.kind === 'match') {
          return { created: false, comment: existing.comment };
        }
        throw new ApiDomainError({
          code: 'IDEMPOTENCY_CONFLICT',
          message: 'Esta chave de envio já foi utilizada com um conteúdo diferente.',
          statusCode: 409,
        });
      }
      throw error;
    }
  }

  async editComment(input: {
    readonly commentId: string;
    readonly actorUserId: string;
    readonly body: string;
  }): Promise<PublicCommentRecord> {
    return this.prisma.$transaction(async (tx) => {
      const found = await tx.comment.findFirst({
        where: {
          id: input.commentId,
          content: {
            kind: ContentKind.ARTICLE,
            status: ContentStatus.PUBLISHED,
            publishedRevisionId: { not: null },
          },
        },
        select: {
          id: true,
          authorUserId: true,
          status: true,
          version: true,
        },
      });
      if (!found) {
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
      if (found.status !== CommentStatus.VISIBLE) {
        throw new ApiDomainError({
          code: 'COMMENT_NOT_EDITABLE',
          message: 'Comentários ocultos pela moderação não podem ser editados.',
          statusCode: 409,
        });
      }

      const updated = await tx.comment.update({
        where: { id: found.id },
        data: {
          body: input.body,
          version: { increment: 1 },
          editedAt: new Date(),
        },
        select: PUBLIC_COMMENT_SELECT,
      });

      return projectCommentRow(updated);
    });
  }

  async reportComment(input: {
    readonly commentId: string;
    readonly reporterUserId: string;
    readonly reason: ReportReasonValue;
    readonly details: string | null;
  }) {
    const comment = await this.prisma.comment.findFirst({
      where: {
        id: input.commentId,
        content: {
          kind: ContentKind.ARTICLE,
          status: ContentStatus.PUBLISHED,
          publishedRevisionId: { not: null },
        },
      },
      select: {
        id: true,
        status: true,
        version: true,
      },
    });
    if (!comment) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }
    if (comment.status !== CommentStatus.VISIBLE) {
      throw new ApiDomainError({
        code: 'COMMENT_ALREADY_HIDDEN',
        message: 'Este comentário já foi ocultado pela moderação.',
        statusCode: 409,
      });
    }

    try {
      const created = await this.prisma.report.create({
        data: {
          id: `rep_${crypto.randomUUID().replace(/-/g, '')}`,
          commentId: comment.id,
          reporterUserId: input.reporterUserId,
          reason: toPrismaReportReason(input.reason),
          details: input.details,
          commentVersion: comment.version,
          status: ReportStatus.OPEN,
        },
        select: {
          id: true,
          commentId: true,
          reason: true,
          status: true,
          commentVersion: true,
          createdAt: true,
        },
      });

      return {
        id: created.id,
        commentId: created.commentId,
        reason: fromPrismaReportReason(created.reason),
        status: created.status,
        commentVersion: created.commentVersion,
        createdAt: created.createdAt.toISOString(),
      };
    } catch (error) {
      if (isPrismaUniqueError(error)) {
        throw new ApiDomainError({
          code: 'REPORT_ALREADY_OPEN',
          message: 'Você já possui uma denúncia em aberto para este comentário.',
          statusCode: 409,
        });
      }
      throw error;
    }
  }

  async listModerationQueue(query: {
    readonly status: 'OPEN' | 'ALL';
    readonly limit: number;
  }): Promise<readonly ModerationQueueItem[]> {
    const reports = await this.prisma.report.findMany({
      where: query.status === 'OPEN' ? { status: ReportStatus.OPEN } : undefined,
      take: query.limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        commentId: true,
        reason: true,
        details: true,
        status: true,
        commentVersion: true,
        createdAt: true,
        resolvedAt: true,
        reporter: {
          select: {
            id: true,
            name: true,
          },
        },
        comment: {
          select: {
            id: true,
            body: true,
            status: true,
            version: true,
            author: {
              select: { name: true },
            },
            content: {
              select: {
                id: true,
                slug: true,
                publishedRevision: { select: { title: true } },
              },
            },
            moderationActions: {
              take: 1,
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              select: {
                id: true,
                action: true,
                reason: true,
                createdAt: true,
                moderator: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    const commentIds = [...new Set(reports.map((r) => r.commentId))];
    const openCounts =
      commentIds.length > 0
        ? await this.prisma.report.groupBy({
            by: ['commentId'],
            where: {
              commentId: { in: commentIds },
              status: ReportStatus.OPEN,
            },
            _count: { _all: true },
          })
        : [];
    const openCountByComment = new Map(openCounts.map((c) => [c.commentId, c._count._all]));

    return reports.map((row) => {
      const lastAction = row.comment.moderationActions[0] ?? null;
      return {
        id: row.id,
        commentId: row.commentId,
        reason: fromPrismaReportReason(row.reason),
        details: row.details,
        status: row.status,
        commentVersion: row.commentVersion,
        currentCommentVersion: row.comment.version,
        commentStatus: row.comment.status,
        commentBodyExcerpt: buildExcerpt(row.comment.body, 300),
        commentAuthorDisplayName: row.comment.author.name,
        articleId: row.comment.content.id,
        articleSlug: row.comment.content.slug,
        articleTitle: row.comment.content.publishedRevision?.title ?? row.comment.content.slug,
        openReportCount: openCountByComment.get(row.commentId) ?? 0,
        reporterUserId: row.reporter.id,
        reporterDisplayName: row.reporter.name,
        lastModerationAction: lastAction
          ? {
              id: lastAction.id,
              action: fromPrismaModerationAction(lastAction.action),
              reason: lastAction.reason,
              moderatorDisplayName: lastAction.moderator.name,
              createdAt: lastAction.createdAt.toISOString(),
            }
          : null,
        createdAt: row.createdAt.toISOString(),
        resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      };
    });
  }

  private async executeModerationInTransaction(
    tx: Prisma.TransactionClient,
    params: {
      readonly commentId: string;
      readonly reportId: string | null;
      readonly moderatorUserId: string;
      readonly action: ModerationActionValue;
      readonly reason: string;
      readonly version: number;
      readonly requestId: string | null;
    },
  ): Promise<{
    readonly newStatus: CommentStatus;
    readonly newVersion: number;
    readonly closedReportCount: number;
    readonly reportResolutionStatus: ModerationReportStatus;
    readonly moderationAction: ModerationActionAuditRecord;
  }> {
    const comment = await tx.comment.findUnique({
      where: { id: params.commentId },
      select: {
        id: true,
        status: true,
        version: true,
      },
    });
    if (!comment) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }

    if (comment.version !== params.version) {
      throw new ApiDomainError({
        code: 'COMMENT_VERSION_CONFLICT',
        message: 'Este comentário já recebeu outra decisão ou edição recente. Atualize a fila.',
        statusCode: 409,
        currentVersion: comment.version,
      });
    }

    let nextStatus: CommentStatus;
    if (params.action === 'hide') {
      if (comment.status !== CommentStatus.VISIBLE) {
        throw new ApiDomainError({
          code: 'INVALID_MODERATION_TRANSITION',
          message: 'Este comentário já está oculto.',
          statusCode: 409,
          currentVersion: comment.version,
        });
      }
      nextStatus = CommentStatus.HIDDEN;
    } else if (params.action === 'restore') {
      if (comment.status === CommentStatus.VISIBLE) {
        throw new ApiDomainError({
          code: 'INVALID_MODERATION_TRANSITION',
          message: 'Apenas comentários ocultos podem ser restaurados.',
          statusCode: 409,
          currentVersion: comment.version,
        });
      }
      nextStatus = CommentStatus.VISIBLE;
    } else {
      if (comment.status !== CommentStatus.VISIBLE) {
        throw new ApiDomainError({
          code: 'INVALID_MODERATION_TRANSITION',
          message: 'Use restaurar com nova justificativa para reexibir um comentário oculto.',
          statusCode: 409,
          currentVersion: comment.version,
        });
      }
      nextStatus = CommentStatus.VISIBLE;
    }

    const updated = await tx.comment.updateMany({
      where: {
        id: comment.id,
        version: params.version,
      },
      data: {
        status: nextStatus,
        version: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      const latest = await tx.comment.findUnique({
        where: { id: comment.id },
        select: { version: true },
      });
      throw new ApiDomainError({
        code: 'COMMENT_VERSION_CONFLICT',
        message: 'Conflito concorrente de moderação detectado. Atualize a fila antes de decidir.',
        statusCode: 409,
        currentVersion: latest?.version,
      });
    }

    const newVersion = params.version + 1;
    const now = new Date();
    const reportResolutionStatus: ReportStatus =
      params.action === 'hide' ? ReportStatus.ACTIONED : ReportStatus.DISMISSED;

    const closed = await tx.report.updateMany({
      where: {
        commentId: comment.id,
        status: ReportStatus.OPEN,
        commentVersion: { lte: params.version },
      },
      data: {
        status: reportResolutionStatus,
        resolvedAt: now,
      },
    });

    const createdAction = await tx.moderationAction.create({
      data: {
        id: `mod_${crypto.randomUUID().replace(/-/g, '')}`,
        commentId: comment.id,
        reportId: params.reportId,
        moderatorUserId: params.moderatorUserId,
        action: toPrismaModerationAction(params.action),
        reason: params.reason,
        previousStatus: comment.status,
        newStatus: nextStatus,
        targetVersion: params.version,
        newVersion,
        requestId: params.requestId,
      },
      select: {
        id: true,
        commentId: true,
        reportId: true,
        moderatorUserId: true,
        action: true,
        reason: true,
        previousStatus: true,
        newStatus: true,
        targetVersion: true,
        newVersion: true,
        requestId: true,
        createdAt: true,
        moderator: { select: { name: true } },
      },
    });

    return {
      newStatus: nextStatus,
      newVersion,
      closedReportCount: closed.count,
      reportResolutionStatus,
      moderationAction: {
        id: createdAction.id,
        commentId: createdAction.commentId,
        reportId: createdAction.reportId,
        moderatorUserId: createdAction.moderatorUserId,
        moderatorDisplayName: createdAction.moderator.name,
        action: fromPrismaModerationAction(createdAction.action),
        reason: createdAction.reason,
        previousStatus: createdAction.previousStatus,
        newStatus: createdAction.newStatus,
        targetVersion: createdAction.targetVersion,
        newVersion: createdAction.newVersion,
        requestId: createdAction.requestId,
        createdAt: createdAction.createdAt.toISOString(),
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
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const report = await tx.report.findUnique({
            where: { id: input.reportId },
            select: {
              id: true,
              commentId: true,
              status: true,
              comment: { select: { version: true } },
            },
          });
          if (!report) {
            throw new ApiDomainError({
              code: 'REPORT_NOT_FOUND',
              message: 'Denúncia não encontrada.',
              statusCode: 404,
            });
          }
          if (report.status !== ReportStatus.OPEN) {
            throw new ApiDomainError({
              code: 'REPORT_ALREADY_RESOLVED',
              message: 'Esta denúncia já foi decidida. Atualize a fila para ver o estado atual.',
              statusCode: 409,
              currentVersion: report.comment.version,
            });
          }

          const result = await this.executeModerationInTransaction(tx, {
            commentId: report.commentId,
            reportId: report.id,
            moderatorUserId: input.moderatorUserId,
            action: input.action,
            reason: input.reason,
            version: input.version,
            requestId: input.requestId,
          });

          return {
            reportId: report.id,
            commentId: report.commentId,
            status: result.reportResolutionStatus,
            commentStatus: result.newStatus,
            commentVersion: result.newVersion,
            closedReportCount: result.closedReportCount,
            moderationAction: result.moderationAction,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaSerializationError(error)) {
        throw new ApiDomainError({
          code: 'COMMENT_VERSION_CONFLICT',
          message: 'Conflito concorrente de moderação detectado. Atualize a fila antes de decidir.',
          statusCode: 409,
        });
      }
      throw error;
    }
  }

  async moderateComment(input: {
    readonly commentId: string;
    readonly moderatorUserId: string;
    readonly action: ModerationActionValue;
    readonly reason: string;
    readonly version: number;
    readonly requestId: string | null;
  }): Promise<ModerateCommentOutcome> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const result = await this.executeModerationInTransaction(tx, {
            commentId: input.commentId,
            reportId: null,
            moderatorUserId: input.moderatorUserId,
            action: input.action,
            reason: input.reason,
            version: input.version,
            requestId: input.requestId,
          });

          return {
            commentId: input.commentId,
            commentStatus: result.newStatus,
            commentVersion: result.newVersion,
            closedReportCount: result.closedReportCount,
            moderationAction: result.moderationAction,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaSerializationError(error)) {
        throw new ApiDomainError({
          code: 'COMMENT_VERSION_CONFLICT',
          message: 'Conflito concorrente de moderação detectado. Atualize a fila antes de decidir.',
          statusCode: 409,
        });
      }
      throw error;
    }
  }

  async listModerationActions(query: {
    readonly commentId?: string;
    readonly limit: number;
  }): Promise<readonly ModerationActionAuditRecord[]> {
    const rows = await this.prisma.moderationAction.findMany({
      where: query.commentId ? { commentId: query.commentId } : undefined,
      take: query.limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        commentId: true,
        reportId: true,
        moderatorUserId: true,
        action: true,
        reason: true,
        previousStatus: true,
        newStatus: true,
        targetVersion: true,
        newVersion: true,
        requestId: true,
        createdAt: true,
        moderator: { select: { name: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      commentId: row.commentId,
      reportId: row.reportId,
      moderatorUserId: row.moderatorUserId,
      moderatorDisplayName: row.moderator.name,
      action: fromPrismaModerationAction(row.action),
      reason: row.reason,
      previousStatus: row.previousStatus,
      newStatus: row.newStatus,
      targetVersion: row.targetVersion,
      newVersion: row.newVersion,
      requestId: row.requestId,
      createdAt: row.createdAt.toISOString(),
    }));
  }
}
