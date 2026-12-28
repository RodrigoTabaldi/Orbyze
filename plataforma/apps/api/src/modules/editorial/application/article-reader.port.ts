import type { ArticleDetailEntity, ArticleEntity, ArticleType } from '../domain/article.entity.js';

export const ARTICLE_READER_TOKEN = Symbol('ARTICLE_READER_TOKEN');

export interface ArticleReaderPageQuery {
  readonly topic: string | null;
  readonly type: ArticleType | null;
  readonly take: number;
  readonly after: {
    readonly publishedAt: Date;
    readonly id: string;
  } | null;
}

export interface ArticleReader {
  findPublishedPage(query: ArticleReaderPageQuery): Promise<ArticleEntity[]>;
  findPublishedBySlug(slug: string): Promise<ArticleDetailEntity | null>;
}
