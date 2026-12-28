import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaReadService } from '../../../database/prisma.service.js';
import {
  encodeUnifiedSearchCursor,
  type UnifiedSearchQueryInput,
  type UnifiedSearchQueryResult,
  type UnifiedSearchReader,
} from '../application/unified-search.port.js';
import {
  buildCanonicalContentUrl,
  mapContentKindToPublicType,
  mapTypeFilterToContentKind,
  type SearchContentKind,
} from '../domain/search-normalization.js';

interface RawSearchRow {
  content_id: string;
  kind: SearchContentKind;
  slug: string;
  title: string;
  summary: string | null;
  url: string;
  published_at: Date | null;
  topic_slug: string | null;
  exact_rank: number;
  text_rank: number;
}

@Injectable()
export class PrismaUnifiedSearchReader implements UnifiedSearchReader {
  constructor(
    @Inject(PrismaReadService)
    private readonly prisma: PrismaReadService,
  ) {}

  async search(input: UnifiedSearchQueryInput): Promise<UnifiedSearchQueryResult> {
    const kindFilter = mapTypeFilterToContentKind(input.type);
    const prefixPattern = `${input.normalizedQuery}%`;
    const aliasExactPattern = `% ${input.normalizedQuery} %`;

    const kindClause = kindFilter
      ? Prisma.sql`AND sp."kind" = ${kindFilter}::"ContentKind"`
      : Prisma.sql`AND sp."kind" IN ('ARTICLE'::"ContentKind", 'CONCEPT'::"ContentKind", 'GUIDE'::"ContentKind", 'TOOL'::"ContentKind")`;

    const cursorClause = input.cursor
      ? Prisma.sql`
          AND (
            ranked.exact_rank < ${input.cursor.exactRank}
            OR (
              ranked.exact_rank = ${input.cursor.exactRank}
              AND ranked.text_rank < ${input.cursor.textRank}
            )
            OR (
              ranked.exact_rank = ${input.cursor.exactRank}
              AND ranked.text_rank = ${input.cursor.textRank}
              AND COALESCE(ranked.published_at, '1970-01-01T00:00:00Z'::timestamptz) < ${new Date(input.cursor.publishedAt)}
            )
            OR (
              ranked.exact_rank = ${input.cursor.exactRank}
              AND ranked.text_rank = ${input.cursor.textRank}
              AND COALESCE(ranked.published_at, '1970-01-01T00:00:00Z'::timestamptz) = ${new Date(input.cursor.publishedAt)}
              AND ranked.content_id < ${input.cursor.contentId}
            )
          )
        `
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<RawSearchRow[]>(Prisma.sql`
      WITH ranked AS (
        SELECT
          sp."content_id",
          sp."kind",
          sp."slug",
          sp."title",
          sp."summary",
          sp."url",
          sp."published_at",
          sp."topic_slug",
          CASE
            WHEN sp."normalized_title" = ${input.normalizedQuery} THEN 3
            WHEN sp."slug" = ${input.normalizedQuery} THEN 2
            WHEN (' ' || sp."aliases_text" || ' ') LIKE ${aliasExactPattern} THEN 1
            ELSE 0
          END AS exact_rank,
          ROUND(
            ts_rank_cd(
              sp."search_vector",
              plainto_tsquery('simple', ${input.normalizedQuery}),
              32
            )::numeric,
            6
          )::double precision AS text_rank
        FROM "search_projections" sp
        INNER JOIN "contents" c ON c."id" = sp."content_id"
        WHERE sp."status" = 'PUBLISHED'::"ContentStatus"
          AND c."status" = 'PUBLISHED'::"ContentStatus"
          ${kindClause}
          AND (
            sp."search_vector" @@ plainto_tsquery('simple', ${input.normalizedQuery})
            OR sp."normalized_title" = ${input.normalizedQuery}
            OR sp."normalized_title" LIKE ${prefixPattern}
            OR (' ' || sp."aliases_text" || ' ') LIKE ${aliasExactPattern}
          )
      )
      SELECT
        ranked.content_id,
        ranked.kind,
        ranked.slug,
        ranked.title,
        ranked.summary,
        ranked.url,
        ranked.published_at,
        ranked.topic_slug,
        ranked.exact_rank,
        ranked.text_rank
      FROM ranked
      WHERE 1 = 1
      ${cursorClause}
      ORDER BY
        ranked.exact_rank DESC,
        ranked.text_rank DESC,
        COALESCE(ranked.published_at, '1970-01-01T00:00:00Z'::timestamptz) DESC,
        ranked.content_id DESC
      LIMIT ${input.limit + 1}
    `);

    const hasNext = rows.length > input.limit;
    const pageRows = hasNext ? rows.slice(0, input.limit) : rows;
    const last = pageRows.at(-1);

    return {
      items: pageRows.map((row) => ({
        id: row.content_id,
        kind: mapContentKindToPublicType(row.kind),
        slug: row.slug,
        title: row.title,
        summary: row.summary,
        url: row.url || buildCanonicalContentUrl(row.kind, row.slug),
        publishedAt: row.published_at ? row.published_at.toISOString() : null,
        topicSlug: row.topic_slug,
        exactMatch: row.exact_rank > 0,
      })),
      nextCursor:
        hasNext && last
          ? encodeUnifiedSearchCursor({
              q: input.normalizedQuery,
              type: input.type,
              exactRank: Number(last.exact_rank),
              textRank: Number(last.text_rank),
              publishedAt: (last.published_at ?? new Date('1970-01-01T00:00:00Z')).toISOString(),
              contentId: last.content_id,
            })
          : null,
    };
  }
}
