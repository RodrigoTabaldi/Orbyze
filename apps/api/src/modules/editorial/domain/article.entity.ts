import { calculateReadingMinutes, resolveApplicableReviewedAt } from './reading-time.js';

export type ContentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export const ARTICLE_TYPES = ['news', 'analysis', 'editorial_guide'] as const;
export type ArticleType = (typeof ARTICLE_TYPES)[number];

export interface ArticleSourceItem {
  readonly label: string;
  readonly url: string;
  readonly claim: string;
  readonly publishedAt: string | null;
  readonly accessedAt: string | null;
  readonly kind: 'primary' | 'documentation' | 'observation';
}

export interface ArticleSections {
  readonly context: string;
  readonly change: string;
  readonly practicalEffect: string;
  readonly limits: string;
  readonly suggestedTest: string;
}

export interface ArticleRelatedLink {
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
}

export interface ArticlePrimaryAction {
  readonly label: string;
  readonly href: string;
}

export interface ArticleRevisionEntity {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly summary: string | null;
  readonly type: ArticleType;
  readonly featured: boolean;
  readonly readingMinutes: number | null;
  readonly bodyMarkdown?: string | null;
  readonly eventDate: Date | null;
  readonly reviewedAt: Date | null;
  readonly createdAt: Date;
}

export interface ArticleEntity {
  readonly id: string;
  readonly slug: string;
  readonly topic: string | null;
  readonly status: ContentStatus;
  readonly publishedAt: Date | null;
  readonly publishedRevision: ArticleRevisionEntity | null;
}

export interface ArticleDetailEntity extends ArticleEntity {
  readonly authorName: string;
  readonly twoSentenceSynthesis: string | null;
  readonly bodyMarkdown: string;
  readonly sections: ArticleSections;
  readonly sources: ArticleSourceItem[];
  readonly discussionPrompt: string;
  readonly primaryAction: ArticlePrimaryAction;
  readonly concept: ArticleRelatedLink | null;
  readonly guide: ArticleRelatedLink | null;
  readonly isFictional: boolean;
}

export interface PublishedArticleItem {
  readonly id: string;
  readonly slug: string;
  readonly type: ArticleType;
  readonly featured: boolean;
  readonly title: string;
  readonly summary: string | null;
  readonly topic: string | null;
  readonly readingMinutes: number | null;
  readonly eventDate: string | null;
  readonly publishedAt: string;
  readonly reviewedAt: string | null;
}

export interface PublishedArticleDetail extends PublishedArticleItem {
  readonly authorName: string;
  readonly twoSentenceSynthesis: string;
  readonly bodyMarkdown: string;
  readonly sections: ArticleSections;
  readonly sources: ArticleSourceItem[];
  readonly discussionPrompt: string;
  readonly primaryAction: ArticlePrimaryAction;
  readonly concept: ArticleRelatedLink | null;
  readonly guide: ArticleRelatedLink | null;
  readonly isFictional: boolean;
}

export function isPublishedArticle(article: ArticleEntity): boolean {
  return (
    article.status === 'PUBLISHED' &&
    article.publishedAt instanceof Date &&
    !Number.isNaN(article.publishedAt.getTime()) &&
    article.publishedRevision !== null
  );
}

export function comparePublishedArticlesDesc(
  a: Pick<PublishedArticleItem, 'publishedAt' | 'id'>,
  b: Pick<PublishedArticleItem, 'publishedAt' | 'id'>,
): number {
  const timeDiff = Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  if (timeDiff !== 0) {
    return timeDiff;
  }
  if (b.id > a.id) {
    return 1;
  }
  if (b.id < a.id) {
    return -1;
  }
  return 0;
}

export function projectPublishedArticle(article: ArticleEntity): PublishedArticleItem {
  if (!isPublishedArticle(article) || !article.publishedAt || !article.publishedRevision) {
    throw new Error(`Artigo ${article.id} não possui revisão publicada válida.`);
  }

  const rev = article.publishedRevision;
  const computedReadingMinutes =
    typeof rev.bodyMarkdown === 'string' && rev.bodyMarkdown.trim().length > 0
      ? calculateReadingMinutes(rev.bodyMarkdown)
      : rev.readingMinutes;

  return {
    id: article.id,
    slug: article.slug,
    type: rev.type,
    featured: rev.featured,
    title: rev.title,
    summary: rev.summary,
    topic: article.topic,
    readingMinutes: computedReadingMinutes,
    eventDate: rev.eventDate ? rev.eventDate.toISOString() : null,
    publishedAt: article.publishedAt.toISOString(),
    reviewedAt: resolveApplicableReviewedAt(article.publishedAt, rev.reviewedAt),
  };
}

export function projectPublishedArticleDetail(
  article: ArticleDetailEntity,
): PublishedArticleDetail {
  const base = projectPublishedArticle(article);
  const fullTextForReadingTime = [
    article.sections.context,
    article.sections.change,
    article.sections.practicalEffect,
    article.sections.limits,
    article.sections.suggestedTest,
    article.bodyMarkdown,
  ]
    .filter((part) => typeof part === 'string' && part.trim().length > 0)
    .join('\n\n');

  const readingMinutes = calculateReadingMinutes(
    article.bodyMarkdown.trim().length > 0 ? article.bodyMarkdown : fullTextForReadingTime,
  );

  return {
    ...base,
    readingMinutes,
    authorName: article.authorName,
    twoSentenceSynthesis:
      article.twoSentenceSynthesis ??
      base.summary ??
      'Análise editorial da Orbyze com fontes verificáveis e teste prático sugerido.',
    bodyMarkdown: article.bodyMarkdown,
    sections: article.sections,
    sources: article.sources,
    discussionPrompt: article.discussionPrompt,
    primaryAction: article.primaryAction,
    concept: article.concept,
    guide: article.guide,
    isFictional: article.isFictional,
  };
}
