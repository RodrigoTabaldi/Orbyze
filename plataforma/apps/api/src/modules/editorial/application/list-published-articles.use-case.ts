import { ApiDomainError } from '../../../common/api-error.js';
import {
  comparePublishedArticlesDesc,
  isPublishedArticle,
  projectPublishedArticle,
  type ArticleType,
  type PublishedArticleItem,
} from '../domain/article.entity.js';
import { decodeArticleCursor, encodeArticleCursor } from './article-cursor.js';
import type { ArticleReader } from './article-reader.port.js';

export const DEFAULT_ARTICLES_LIMIT = 12;
export const MAX_ARTICLES_LIMIT = 50;

export interface ListPublishedArticlesInput {
  readonly limit?: number;
  readonly topic?: string | null;
  readonly type?: ArticleType | null;
  readonly cursor?: string | null;
}

export interface ListPublishedArticlesOutput {
  readonly items: PublishedArticleItem[];
  readonly nextCursor: string | null;
}

export class ListPublishedArticles {
  constructor(private readonly reader: ArticleReader) {}

  async execute(input: ListPublishedArticlesInput = {}): Promise<ListPublishedArticlesOutput> {
    const limit = input.limit ?? DEFAULT_ARTICLES_LIMIT;
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_ARTICLES_LIMIT) {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'Use de 1 a 50.',
        statusCode: 400,
        details: [{ field: 'limit', message: 'Informe um número inteiro entre 1 e 50.' }],
      });
    }

    const normalizedTopic =
      typeof input.topic === 'string' && input.topic.trim().length > 0
        ? input.topic.trim().toLowerCase()
        : null;

    const normalizedType = input.type ?? null;

    const decodedCursor =
      typeof input.cursor === 'string' && input.cursor.length > 0
        ? decodeArticleCursor(input.cursor, {
            topic: normalizedTopic,
            type: normalizedType,
          })
        : null;

    const after = decodedCursor
      ? {
          publishedAt: new Date(decodedCursor.publishedAt),
          id: decodedCursor.id,
        }
      : null;

    const rawRecords = await this.reader.findPublishedPage({
      topic: normalizedTopic,
      type: normalizedType,
      take: limit + 1,
      after,
    });

    // Defesa em profundidade: garante visibilidade apenas de revisões publicadas,
    // aplica filtros de tema e tipo antes da paginação e ordena por (publishedAt, id) DESC.
    const filtered = rawRecords
      .filter((record) => isPublishedArticle(record))
      .filter((record) => (normalizedTopic ? record.topic === normalizedTopic : true))
      .map((record) => projectPublishedArticle(record))
      .filter((item) => (normalizedType ? item.type === normalizedType : true))
      .filter((item) => {
        if (!after) {
          return true;
        }
        const itemTime = Date.parse(item.publishedAt);
        const cursorTime = after.publishedAt.getTime();
        return itemTime < cursorTime || (itemTime === cursorTime && item.id < after.id);
      })
      .sort(comparePublishedArticlesDesc);

    const hasNext = filtered.length > limit;
    const items = hasNext ? filtered.slice(0, limit) : filtered;
    const lastItem = items.at(-1);

    const nextCursor =
      hasNext && lastItem
        ? encodeArticleCursor({
            topic: normalizedTopic,
            type: normalizedType,
            publishedAt: lastItem.publishedAt,
            id: lastItem.id,
          })
        : null;

    return {
      items,
      nextCursor,
    };
  }
}
