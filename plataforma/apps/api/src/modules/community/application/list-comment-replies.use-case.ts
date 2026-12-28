import { ApiDomainError } from '../../../common/api-error.js';
import type { PublicCommentRecord, PublicCommentThread } from '../domain/discussion.entity.js';
import type { CommunityRepository } from './comment-repository.port.js';
import {
  decodeCommunityCursor,
  InvalidCommunityCursorError,
  type DecodedTimeIdCursor,
} from './community-cursor.js';

export const DEFAULT_REPLIES_LIMIT = 20;
export const MAX_REPLIES_LIMIT = 50;

export class ListCommentReplies {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(input: {
    readonly commentId: string;
    readonly limit?: number;
    readonly cursor?: string | null;
  }): Promise<{
    readonly parentCommentId: string;
    readonly articleId: string;
    readonly items: readonly PublicCommentRecord[];
    readonly nextCursor: string | null;
  }> {
    const commentId = input.commentId.trim();
    if (!commentId) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }

    const rawLimit = input.limit ?? DEFAULT_REPLIES_LIMIT;
    const safeLimit = Math.min(Math.max(1, Math.trunc(rawLimit)), MAX_REPLIES_LIMIT);

    let after: DecodedTimeIdCursor | undefined;
    if (input.cursor && input.cursor.trim().length > 0) {
      try {
        after = decodeCommunityCursor(input.cursor.trim(), 'replies');
      } catch (error) {
        if (error instanceof InvalidCommunityCursorError) {
          throw new ApiDomainError({
            code: 'INVALID_CURSOR',
            message: 'Cursor de paginação inválido para respostas.',
            statusCode: 400,
          });
        }
        throw error;
      }
    }

    const found = await this.repository.listCommentReplies({
      commentId,
      limit: safeLimit,
      after,
    });
    if (!found) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário ou artigo associado não encontrado.',
        statusCode: 404,
      });
    }

    return found;
  }
}

export class GetCommentThread {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(rawCommentId: string): Promise<{
    readonly comment: PublicCommentRecord;
    readonly thread: PublicCommentThread;
  }> {
    const commentId = rawCommentId.trim();
    if (!commentId) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }
    const found = await this.repository.getPublicCommentThread(commentId);
    if (!found) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado ou pertencente a artigo arquivado.',
        statusCode: 404,
      });
    }
    return found;
  }
}
