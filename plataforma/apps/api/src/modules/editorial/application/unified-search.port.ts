import type { SearchTypeFilter } from '../domain/search-normalization.js';

export type PublicSearchItemKind = 'article' | 'concept' | 'guide' | 'tool';

export interface UnifiedSearchItem {
  id: string;
  kind: PublicSearchItemKind;
  slug: string;
  title: string;
  summary: string | null;
  url: string;
  publishedAt: string | null;
  topicSlug: string | null;
  exactMatch: boolean;
}

export interface UnifiedSearchCursorPayload {
  q: string;
  type: SearchTypeFilter;
  exactRank: number;
  textRank: number;
  publishedAt: string;
  contentId: string;
}

export interface UnifiedSearchQueryInput {
  normalizedQuery: string;
  type: SearchTypeFilter;
  limit: number;
  cursor: UnifiedSearchCursorPayload | null;
}

export interface UnifiedSearchQueryResult {
  items: UnifiedSearchItem[];
  nextCursor: string | null;
}

export interface UnifiedSearchReader {
  search(input: UnifiedSearchQueryInput): Promise<UnifiedSearchQueryResult>;
}

export const UNIFIED_SEARCH_READER_TOKEN = Symbol('UNIFIED_SEARCH_READER_TOKEN');

export function encodeUnifiedSearchCursor(payload: UnifiedSearchCursorPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeUnifiedSearchCursor(
  raw: string,
  expected: { q: string; type: SearchTypeFilter },
): UnifiedSearchCursorPayload | null {
  try {
    const decoded = Buffer.from(raw, 'base64url').toString('utf8');
    const parsed = JSON.parse(decoded) as Partial<UnifiedSearchCursorPayload>;
    if (
      typeof parsed.q !== 'string' ||
      typeof parsed.type !== 'string' ||
      typeof parsed.exactRank !== 'number' ||
      typeof parsed.textRank !== 'number' ||
      typeof parsed.publishedAt !== 'string' ||
      typeof parsed.contentId !== 'string'
    ) {
      return null;
    }
    if (parsed.q !== expected.q || parsed.type !== expected.type) {
      return null;
    }
    if (Number.isNaN(Date.parse(parsed.publishedAt))) {
      return null;
    }
    return parsed as UnifiedSearchCursorPayload;
  } catch {
    return null;
  }
}
