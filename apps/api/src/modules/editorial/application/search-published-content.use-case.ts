import { ApiDomainError } from '../../../common/api-error.js';
import {
  MAX_SEARCH_QUERY_LENGTH,
  normalizeSearchText,
  parseSearchTypeFilter,
  type SearchTypeFilter,
} from '../domain/search-normalization.js';
import {
  decodeUnifiedSearchCursor,
  type UnifiedSearchQueryResult,
  type UnifiedSearchReader,
} from './unified-search.port.js';

export interface SearchPublishedContentInput {
  q?: string;
  type?: string;
  limit?: number;
  cursor?: string;
}

export class SearchPublishedContent {
  constructor(private readonly reader: UnifiedSearchReader) {}

  async execute(input: SearchPublishedContentInput): Promise<UnifiedSearchQueryResult> {
    const rawTrimmed = (input.q ?? '').trim();
    if (rawTrimmed.length > MAX_SEARCH_QUERY_LENGTH) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: `A busca aceita no máximo ${MAX_SEARCH_QUERY_LENGTH} caracteres.`,
        details: [
          {
            field: 'q',
            message: `Tamanho máximo de ${MAX_SEARCH_QUERY_LENGTH} caracteres excedido.`,
          },
        ],
      });
    }

    const normalizedQuery = normalizeSearchText(rawTrimmed);
    if (!normalizedQuery) {
      return {
        items: [],
        nextCursor: null,
      };
    }

    const type: SearchTypeFilter = parseSearchTypeFilter(input.type);
    const limit = Math.min(Math.max(input.limit ?? 20, 1), 50);

    const decodedCursor = input.cursor
      ? decodeUnifiedSearchCursor(input.cursor, { q: normalizedQuery, type })
      : null;

    if (input.cursor && !decodedCursor) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'INVALID_CURSOR',
        message: 'Cursor de paginação inválido para os filtros informados.',
      });
    }

    return this.reader.search({
      normalizedQuery,
      type,
      limit,
      cursor: decodedCursor,
    });
  }
}
