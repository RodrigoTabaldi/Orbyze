import { ApiDomainError } from '../../../common/api-error.js';
import type { PublicCommentThread } from '../domain/discussion.entity.js';
import type { CommunityRepository } from './comment-repository.port.js';
import {
  decodeCommunityCursor,
  InvalidCommunityCursorError,
  type DecodedTimeIdCursor,
} from './community-cursor.js';

export const DEFAULT_ARTICLE_COMMENTS_LIMIT = 20;
export const MAX_ARTICLE_COMMENTS_LIMIT = 50;

export class ListArticleComments {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(input: {
    readonly articleIdOrSlug: string;
    readonly limit?: number;
    readonly cursor?: string | null;
  }): Promise<{
    readonly articleId: string;
    readonly articleSlug: string;
    readonly visibleCount: number;
    readonly threads: readonly PublicCommentThread[];
    readonly nextCursor: string | null;
  }> {
    const idOrSlug = input.articleIdOrSlug.trim();
    if (!idOrSlug) {
      throw new ApiDomainError({
        code: 'ARTICLE_NOT_FOUND',
        message: 'Artigo não encontrado ou arquivado.',
        statusCode: 404,
      });
    }

    const rawLimit = input.limit ?? DEFAULT_ARTICLE_COMMENTS_LIMIT;
    const safeLimit = Math.min(Math.max(1, Math.trunc(rawLimit)), MAX_ARTICLE_COMMENTS_LIMIT);

    let after: DecodedTimeIdCursor | undefined;
    if (input.cursor && input.cursor.trim().length > 0) {
      try {
        after = decodeCommunityCursor(input.cursor.trim(), 'roots');
      } catch (error) {
        if (error instanceof InvalidCommunityCursorError) {
          throw new ApiDomainError({
            code: 'INVALID_CURSOR',
            message: 'Cursor de paginação inválido para comentários.',
            statusCode: 400,
          });
        }
        throw error;
      }
    }

    const found = await this.repository.listArticleComments({
      articleIdOrSlug: idOrSlug,
      limit: safeLimit,
      after,
    });

    if (!found) {
      throw new ApiDomainError({
        code: 'ARTICLE_NOT_FOUND',
        message: 'Artigo não encontrado ou indisponível para comentários.',
        statusCode: 404,
      });
    }

    return found;
  }
}
