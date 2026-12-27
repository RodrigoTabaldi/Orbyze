import { ApiDomainError } from '../../../common/api-error.js';
import {
  isPublishedArticle,
  projectPublishedArticleDetail,
  type PublishedArticleDetail,
} from '../domain/article.entity.js';
import type { ArticleReader } from './article-reader.port.js';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class GetPublishedArticleBySlug {
  constructor(private readonly reader: ArticleReader) {}

  async execute(rawSlug: string): Promise<PublishedArticleDetail> {
    const slug = rawSlug.trim().toLowerCase();
    if (!slug || slug.length > 160 || !SLUG_PATTERN.test(slug)) {
      throw new ApiDomainError({
        code: 'ARTICLE_NOT_FOUND',
        message: 'Artigo não encontrado ou ainda não publicado.',
        statusCode: 404,
      });
    }

    const article = await this.reader.findPublishedBySlug(slug);
    if (!article || !isPublishedArticle(article)) {
      throw new ApiDomainError({
        code: 'ARTICLE_NOT_FOUND',
        message: 'Artigo não encontrado ou ainda não publicado.',
        statusCode: 404,
      });
    }

    return projectPublishedArticleDetail(article);
  }
}
