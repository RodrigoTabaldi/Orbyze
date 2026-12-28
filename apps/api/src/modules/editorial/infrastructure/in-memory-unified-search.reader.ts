import {
  encodeUnifiedSearchCursor,
  type PublicSearchItemKind,
  type UnifiedSearchQueryInput,
  type UnifiedSearchQueryResult,
  type UnifiedSearchReader,
} from '../application/unified-search.port.js';
import {
  buildCanonicalContentUrl,
  buildSearchAliasesText,
  buildSearchTokens,
  normalizeSearchText,
  type SearchContentKind,
} from '../domain/search-normalization.js';

export interface InMemorySearchEntry {
  contentId: string;
  kind: SearchContentKind;
  slug: string;
  title: string;
  summary: string | null;
  bodyText: string;
  topicSlug: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt: string | null;
  explicitAliases?: string[];
}

const KIND_MAP: Record<SearchContentKind, PublicSearchItemKind> = {
  ARTICLE: 'article',
  CONCEPT: 'concept',
  GUIDE: 'guide',
  TOOL: 'tool',
};

export class InMemoryUnifiedSearchReader implements UnifiedSearchReader {
  constructor(private readonly entries: InMemorySearchEntry[] = []) {}

  setEntries(entries: InMemorySearchEntry[]): void {
    this.entries.splice(0, this.entries.length, ...entries);
  }

  async search(input: UnifiedSearchQueryInput): Promise<UnifiedSearchQueryResult> {
    const queryTokens = buildSearchTokens(input.normalizedQuery);
    const ranked = this.entries
      .filter((entry) => entry.status === 'PUBLISHED')
      .filter((entry) => input.type === 'all' || KIND_MAP[entry.kind] === input.type)
      .map((entry) => {
        const normalizedTitle = normalizeSearchText(entry.title);
        const aliasesText = buildSearchAliasesText({
          slug: entry.slug,
          title: entry.title,
          summary: entry.summary,
          explicitAliases: entry.explicitAliases,
        });
        const normalizedBody = normalizeSearchText(`${entry.summary ?? ''} ${entry.bodyText}`);

        const exactRank =
          normalizedTitle === input.normalizedQuery
            ? 2
            : ` ${aliasesText} `.includes(` ${input.normalizedQuery} `)
              ? 1
              : 0;

        const titlePrefix = normalizedTitle.startsWith(input.normalizedQuery);
        const allTokensInTitleOrAlias = queryTokens.every(
          (tok) => normalizedTitle.includes(tok) || aliasesText.includes(tok),
        );
        const allTokensInAny = queryTokens.every(
          (tok) =>
            normalizedTitle.includes(tok) ||
            aliasesText.includes(tok) ||
            normalizedBody.includes(tok),
        );

        if (!exactRank && !titlePrefix && !allTokensInAny) {
          return null;
        }

        const textRank = Number(
          (
            (allTokensInTitleOrAlias ? 0.6 : 0) +
            (titlePrefix ? 0.3 : 0) +
            queryTokens.filter((t) => normalizedBody.includes(t)).length * 0.05
          ).toFixed(6),
        );

        return {
          entry,
          exactRank,
          textRank,
          publishedIso: entry.publishedAt ?? '1970-01-01T00:00:00.000Z',
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => {
        if (b.exactRank !== a.exactRank) return b.exactRank - a.exactRank;
        if (b.textRank !== a.textRank) return b.textRank - a.textRank;
        const dateDiff = Date.parse(b.publishedIso) - Date.parse(a.publishedIso);
        if (dateDiff !== 0) return dateDiff;
        return b.entry.contentId.localeCompare(a.entry.contentId);
      });

    const filteredByCursor = input.cursor
      ? ranked.filter((row) => {
          const c = input.cursor!;
          if (row.exactRank !== c.exactRank) return row.exactRank < c.exactRank;
          if (row.textRank !== c.textRank) return row.textRank < c.textRank;
          const rowTime = Date.parse(row.publishedIso);
          const cursorTime = Date.parse(c.publishedAt);
          if (rowTime !== cursorTime) return rowTime < cursorTime;
          return row.entry.contentId < c.contentId;
        })
      : ranked;

    const hasNext = filteredByCursor.length > input.limit;
    const page = hasNext ? filteredByCursor.slice(0, input.limit) : filteredByCursor;
    const last = page.at(-1);

    return {
      items: page.map((row) => ({
        id: row.entry.contentId,
        kind: KIND_MAP[row.entry.kind],
        slug: row.entry.slug,
        title: row.entry.title,
        summary: row.entry.summary,
        url: buildCanonicalContentUrl(row.entry.kind, row.entry.slug),
        publishedAt: row.entry.publishedAt,
        topicSlug: row.entry.topicSlug,
        exactMatch: row.exactRank > 0,
      })),
      nextCursor:
        hasNext && last
          ? encodeUnifiedSearchCursor({
              q: input.normalizedQuery,
              type: input.type,
              exactRank: last.exactRank,
              textRank: last.textRank,
              publishedAt: last.publishedIso,
              contentId: last.entry.contentId,
            })
          : null,
    };
  }
}
