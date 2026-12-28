import { Inject, Injectable } from '@nestjs/common';
import { ContentKind, ContentStatus, type Prisma } from '@prisma/client';
import { PrismaReadService } from '../../../database/prisma.service.js';
import type { ArticleReader, ArticleReaderPageQuery } from '../application/article-reader.port.js';
import {
  ARTICLE_TYPES,
  type ArticleDetailEntity,
  type ArticleEntity,
  type ArticlePrimaryAction,
  type ArticleRelatedLink,
  type ArticleSections,
  type ArticleSourceItem,
  type ArticleType,
} from '../domain/article.entity.js';

const PUBLISHED_ARTICLE_LIST_SELECT = {
  id: true,
  slug: true,
  status: true,
  publishedAt: true,
  topic: {
    select: {
      slug: true,
    },
  },
  publishedRevision: {
    select: {
      id: true,
      number: true,
      title: true,
      summary: true,
      data: true,
      createdAt: true,
      articleDetail: {
        select: {
          bodyMarkdown: true,
          readingMinutes: true,
          reviewedAt: true,
          sourceDate: true,
        },
      },
    },
  },
} satisfies Prisma.ContentSelect;

const PUBLISHED_ARTICLE_DETAIL_SELECT = {
  id: true,
  slug: true,
  status: true,
  publishedAt: true,
  topic: {
    select: {
      slug: true,
    },
  },
  publishedRevision: {
    select: {
      id: true,
      number: true,
      title: true,
      summary: true,
      data: true,
      createdAt: true,
      articleDetail: {
        select: {
          bodyMarkdown: true,
          sourcesJson: true,
          readingMinutes: true,
          authorName: true,
          reviewedAt: true,
          sourceDate: true,
          relatedConceptId: true,
          relatedGuideId: true,
          isFictional: true,
        },
      },
    },
  },
} satisfies Prisma.ContentSelect;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseArticleType(data: unknown): ArticleType {
  if (isRecord(data) && typeof data.articleType === 'string') {
    if ((ARTICLE_TYPES as readonly string[]).includes(data.articleType)) {
      return data.articleType as ArticleType;
    }
  }
  return 'analysis';
}

function parseOptionalDate(value: unknown): Date | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseSources(raw: unknown): ArticleSourceItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const items: ArticleSourceItem[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) {
      continue;
    }
    const label =
      typeof entry.label === 'string' && entry.label.trim().length > 0
        ? entry.label.trim()
        : typeof entry.title === 'string' && entry.title.trim().length > 0
          ? entry.title.trim()
          : null;
    const url =
      typeof entry.url === 'string' && entry.url.trim().length > 0 ? entry.url.trim() : null;
    if (!label || !url) {
      continue;
    }
    const kind =
      entry.kind === 'primary' || entry.kind === 'documentation' || entry.kind === 'observation'
        ? entry.kind
        : 'primary';
    items.push({
      label,
      url,
      claim: typeof entry.claim === 'string' ? entry.claim.trim() : '',
      publishedAt: typeof entry.publishedAt === 'string' ? entry.publishedAt : null,
      accessedAt: typeof entry.accessedAt === 'string' ? entry.accessedAt : null,
      kind,
    });
  }
  return items;
}

function parseSections(data: unknown, bodyMarkdown: string): ArticleSections {
  if (isRecord(data) && isRecord(data.sections)) {
    const s = data.sections;
    return {
      context: typeof s.context === 'string' ? s.context : '',
      change: typeof s.change === 'string' ? s.change : '',
      practicalEffect: typeof s.practicalEffect === 'string' ? s.practicalEffect : '',
      limits: typeof s.limits === 'string' ? s.limits : '',
      suggestedTest: typeof s.suggestedTest === 'string' ? s.suggestedTest : '',
    };
  }
  return {
    context: bodyMarkdown,
    change: '',
    practicalEffect: '',
    limits: '',
    suggestedTest: '',
  };
}

function parsePrimaryAction(data: unknown): ArticlePrimaryAction {
  if (isRecord(data) && isRecord(data.primaryAction)) {
    const label =
      typeof data.primaryAction.label === 'string' && data.primaryAction.label.trim().length > 0
        ? data.primaryAction.label.trim()
        : 'Praticar no exercício relacionado';
    const href =
      typeof data.primaryAction.href === 'string' && data.primaryAction.href.startsWith('/')
        ? data.primaryAction.href
        : '/#desafio-da-semana';
    return { label, href };
  }
  return {
    label: 'Testar na prática agora',
    href: '/#desafio-da-semana',
  };
}

@Injectable()
export class PrismaArticleReader implements ArticleReader {
  constructor(@Inject(PrismaReadService) private readonly prisma: PrismaReadService) {}

  async findPublishedPage(query: ArticleReaderPageQuery): Promise<ArticleEntity[]> {
    const where: Prisma.ContentWhereInput = {
      kind: ContentKind.ARTICLE,
      status: ContentStatus.PUBLISHED,
      publishedRevisionId: { not: null },
      publishedAt: { not: null },
      ...(query.topic
        ? {
            topic: {
              slug: query.topic,
            },
          }
        : {}),
      ...(query.type
        ? {
            publishedRevision: {
              is: {
                data: {
                  path: ['articleType'],
                  equals: query.type,
                },
              },
            },
          }
        : {}),
      ...(query.after
        ? {
            OR: [
              { publishedAt: { lt: query.after.publishedAt } },
              {
                publishedAt: query.after.publishedAt,
                id: { lt: query.after.id },
              },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.content.findMany({
      where,
      select: PUBLISHED_ARTICLE_LIST_SELECT,
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: query.take,
    });

    return rows.map((row) => {
      const rev = row.publishedRevision;
      const data = rev?.data;
      return {
        id: row.id,
        slug: row.slug,
        topic: row.topic?.slug ?? null,
        status: row.status,
        publishedAt: row.publishedAt,
        publishedRevision: rev
          ? {
              id: rev.id,
              number: rev.number,
              title: rev.title,
              summary: rev.summary,
              type: parseArticleType(data),
              featured: isRecord(data) && data.featured === true,
              readingMinutes: rev.articleDetail?.readingMinutes ?? null,
              bodyMarkdown: rev.articleDetail?.bodyMarkdown ?? null,
              eventDate:
                rev.articleDetail?.sourceDate ??
                (isRecord(data) ? parseOptionalDate(data.eventDate) : null),
              reviewedAt: rev.articleDetail?.reviewedAt ?? null,
              createdAt: rev.createdAt,
            }
          : null,
      };
    });
  }

  private async resolvePublishedRelatedContent(
    kind: ContentKind,
    ref: { slug?: string | null; id?: string | null },
  ): Promise<ArticleRelatedLink | null> {
    if (!ref.slug && !ref.id) {
      return null;
    }
    const related = await this.prisma.content.findFirst({
      where: {
        kind,
        ...(ref.id ? { id: ref.id } : { slug: ref.slug! }),
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
      },
      select: {
        slug: true,
        publishedRevision: {
          select: {
            title: true,
            summary: true,
          },
        },
      },
    });

    if (!related || !related.publishedRevision) {
      return null;
    }

    return {
      slug: related.slug,
      title: related.publishedRevision.title,
      summary: related.publishedRevision.summary,
    };
  }

  async findPublishedBySlug(slug: string): Promise<ArticleDetailEntity | null> {
    const row = await this.prisma.content.findFirst({
      where: {
        kind: ContentKind.ARTICLE,
        slug,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
        publishedAt: { not: null },
      },
      select: PUBLISHED_ARTICLE_DETAIL_SELECT,
    });

    if (!row || !row.publishedRevision || !row.publishedRevision.articleDetail) {
      return null;
    }

    const rev = row.publishedRevision;
    const detail = rev.articleDetail!;
    const data = rev.data;

    const conceptSlug =
      isRecord(data) && typeof data.relatedConceptSlug === 'string'
        ? data.relatedConceptSlug.trim()
        : null;
    const guideSlug =
      isRecord(data) && typeof data.relatedGuideSlug === 'string'
        ? data.relatedGuideSlug.trim()
        : null;

    const [concept, guide] = await Promise.all([
      this.resolvePublishedRelatedContent(ContentKind.CONCEPT, {
        id: detail.relatedConceptId,
        slug: conceptSlug,
      }),
      this.resolvePublishedRelatedContent(ContentKind.GUIDE, {
        id: detail.relatedGuideId,
        slug: guideSlug,
      }),
    ]);

    return {
      id: row.id,
      slug: row.slug,
      topic: row.topic?.slug ?? null,
      status: row.status,
      publishedAt: row.publishedAt,
      publishedRevision: {
        id: rev.id,
        number: rev.number,
        title: rev.title,
        summary: rev.summary,
        type: parseArticleType(data),
        featured: isRecord(data) && data.featured === true,
        readingMinutes: detail.readingMinutes,
        bodyMarkdown: detail.bodyMarkdown,
        eventDate: detail.sourceDate ?? (isRecord(data) ? parseOptionalDate(data.eventDate) : null),
        reviewedAt: detail.reviewedAt,
        createdAt: rev.createdAt,
      },
      authorName: detail.authorName,
      twoSentenceSynthesis:
        isRecord(data) && typeof data.twoSentenceSynthesis === 'string'
          ? data.twoSentenceSynthesis
          : rev.summary,
      bodyMarkdown: detail.bodyMarkdown,
      sections: parseSections(data, detail.bodyMarkdown),
      sources: parseSources(detail.sourcesJson),
      discussionPrompt:
        isRecord(data) && typeof data.discussionPrompt === 'string'
          ? data.discussionPrompt
          : 'Qual critério de verificação você já aplica ou pretende testar na sua rotina?',
      primaryAction: parsePrimaryAction(data),
      concept,
      guide,
      isFictional: detail.isFictional,
    };
  }
}
