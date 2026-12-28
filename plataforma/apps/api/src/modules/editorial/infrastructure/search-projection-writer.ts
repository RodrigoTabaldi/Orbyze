import { ContentKind, ContentStatus, type PrismaClient } from '@prisma/client';
import {
  buildCanonicalContentUrl,
  buildSearchAliasesText,
  normalizeSearchText,
  type SearchContentKind,
} from '../domain/search-normalization.js';
import {
  extractPlainTextFromDocument,
  validateAndSanitizeTiptapDocument,
} from '../domain/tiptap-document.js';

export type SearchProjectionDbClient = Pick<PrismaClient, 'searchProjection' | '$executeRaw'>;

export interface SearchableContentSource {
  id: string;
  kind: ContentKind;
  slug: string;
  status: ContentStatus;
  publishedAt: Date | null;
  topic: { slug: string } | null;
  publishedRevision: {
    id: string;
    number: number;
    title: string;
    summary: string | null;
    documentJson: unknown;
    articleDetail: { bodyMarkdown: string } | null;
    conceptDetail: {
      definitionBeginner: string;
      definitionPro: string;
      exampleMarkdown: string;
    } | null;
    guideDetail: { objective: string; deliverable: string } | null;
    exerciseDetail: { promptMarkdown: string } | null;
    toolDetail: { vendor: string; pricingModel: string } | null;
  } | null;
}

const SEARCHABLE_KINDS = new Set<ContentKind>([
  ContentKind.ARTICLE,
  ContentKind.CONCEPT,
  ContentKind.GUIDE,
  ContentKind.TOOL,
]);

export function isSearchableContentKind(
  kind: ContentKind,
): kind is SearchContentKind & ContentKind {
  return SEARCHABLE_KINDS.has(kind);
}

export function extractBodyTextForProjection(
  rev: NonNullable<SearchableContentSource['publishedRevision']>,
): string {
  let bodyText = '';
  if (rev.documentJson) {
    const validated = validateAndSanitizeTiptapDocument(rev.documentJson);
    if (validated.ok) {
      bodyText = extractPlainTextFromDocument(validated.document);
    }
  }
  if (!bodyText) {
    if (rev.articleDetail) {
      bodyText = rev.articleDetail.bodyMarkdown;
    } else if (rev.conceptDetail) {
      bodyText = [
        rev.conceptDetail.definitionBeginner,
        rev.conceptDetail.definitionPro,
        rev.conceptDetail.exampleMarkdown,
      ].join('\n');
    } else if (rev.guideDetail) {
      bodyText = `${rev.guideDetail.objective}\n${rev.guideDetail.deliverable}`;
    } else if (rev.exerciseDetail) {
      // NUNCA inclui gabarito privado na projeção de busca!
      bodyText = rev.exerciseDetail.promptMarkdown;
    } else if (rev.toolDetail) {
      bodyText = `${rev.toolDetail.vendor} ${rev.toolDetail.pricingModel}`;
    }
  }
  return bodyText;
}

export async function upsertSearchProjectionFromContent(
  prisma: SearchProjectionDbClient,
  content: SearchableContentSource,
  lastEventId: string | null,
  options: { force?: boolean } = {},
): Promise<'updated' | 'archived' | 'skipped'> {
  if (content.status !== ContentStatus.PUBLISHED || !content.publishedRevision) {
    await prisma.searchProjection.updateMany({
      where: { contentId: content.id },
      data: {
        status: ContentStatus.ARCHIVED,
        lastEventId,
      },
    });
    return 'archived';
  }

  const rev = content.publishedRevision;
  if (!options.force) {
    const existingProjection = await prisma.searchProjection.findUnique({
      where: { contentId: content.id },
      select: { revisionNumber: true, lastEventId: true },
    });

    // Proteção contra evento fora de ordem (não regredir revisão mais nova na projeção)
    if (
      existingProjection &&
      existingProjection.revisionNumber > rev.number &&
      existingProjection.lastEventId !== lastEventId
    ) {
      return 'skipped';
    }
  }

  const bodyText = extractBodyTextForProjection(rev);
  const normalizedTitle = normalizeSearchText(rev.title);
  const aliasesText = buildSearchAliasesText({
    slug: content.slug,
    title: rev.title,
    summary: rev.summary,
  });
  const normalizedBody = normalizeSearchText(`${rev.summary ?? ''} ${bodyText}`);
  const url = isSearchableContentKind(content.kind)
    ? buildCanonicalContentUrl(content.kind, content.slug)
    : `/labs/${content.slug}`;

  await prisma.searchProjection.upsert({
    where: { contentId: content.id },
    create: {
      contentId: content.id,
      kind: content.kind,
      slug: content.slug,
      topicSlug: content.topic?.slug ?? null,
      revisionId: rev.id,
      revisionNumber: rev.number,
      title: rev.title,
      normalizedTitle,
      aliasesText,
      summary: rev.summary,
      bodyText,
      url,
      status: ContentStatus.PUBLISHED,
      publishedAt: content.publishedAt,
      lastEventId,
    },
    update: {
      slug: content.slug,
      topicSlug: content.topic?.slug ?? null,
      revisionId: rev.id,
      revisionNumber: rev.number,
      title: rev.title,
      normalizedTitle,
      aliasesText,
      summary: rev.summary,
      bodyText,
      url,
      status: ContentStatus.PUBLISHED,
      publishedAt: content.publishedAt,
      lastEventId,
    },
  });

  await prisma.$executeRaw`
    UPDATE "search_projections"
    SET "search_vector" =
      setweight(to_tsvector('simple', ${normalizedTitle}), 'A') ||
      setweight(to_tsvector('simple', ${aliasesText}), 'A') ||
      setweight(to_tsvector('simple', ${normalizedBody}), 'B')
    WHERE "content_id" = ${content.id}
  `;

  return 'updated';
}
