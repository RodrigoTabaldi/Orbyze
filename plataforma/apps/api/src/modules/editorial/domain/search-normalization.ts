export const MAX_SEARCH_QUERY_LENGTH = 100;

export type SearchContentKind = 'ARTICLE' | 'CONCEPT' | 'GUIDE' | 'TOOL';
export type SearchTypeFilter = 'all' | 'article' | 'concept' | 'guide' | 'tool';

const EDITORIAL_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  [
    'rag',
    'retrieval augmented generation',
    'busca por fontes',
    'geracao aumentada por recuperacao',
  ],
  ['llm', 'modelo de linguagem', 'modelos de linguagem', 'ia generativa'],
  ['alucinacao', 'alucinacoes', 'erro factual', 'prazo inventado', 'checagem'],
  ['ata', 'atas', 'reuniao', 'reunioes', 'resumo de reuniao', 'conferencia'],
  ['prompt', 'prompts', 'instrucao', 'instrucoes', 'engenharia de prompt'],
  ['token', 'tokens', 'custo', 'consumo', 'preco por token'],
  ['avaliacao', 'eval', 'evals', 'benchmark', 'metricas'],
  ['agente', 'agentes', 'automacao', 'fluxo'],
  ['contexto', 'janela de contexto', 'memoria'],
];

/**
 * Normalizes text identically at index time and query time:
 * NFD decomposition removes diacritics (`reunião` -> `reuniao`),
 * lowercases, and collapses non-alphanumeric separators to single spaces.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildCanonicalContentUrl(kind: SearchContentKind, slug: string): string {
  switch (kind) {
    case 'ARTICLE':
      return `/radar/${slug}`;
    case 'CONCEPT':
      return `/atlas/${slug}`;
    case 'GUIDE':
      return `/academy/${slug}`;
    case 'TOOL':
      return `/tools/${slug}`;
  }
}

export function parseSearchTypeFilter(raw?: string | null): SearchTypeFilter {
  switch ((raw ?? '').trim().toLowerCase()) {
    case 'article':
    case 'artigo':
      return 'article';
    case 'concept':
    case 'conceito':
      return 'concept';
    case 'guide':
    case 'guia':
      return 'guide';
    case 'tool':
    case 'ferramenta':
      return 'tool';
    default:
      return 'all';
  }
}

export function mapTypeFilterToContentKind(type: SearchTypeFilter): SearchContentKind | null {
  switch (type) {
    case 'article':
      return 'ARTICLE';
    case 'concept':
      return 'CONCEPT';
    case 'guide':
      return 'GUIDE';
    case 'tool':
      return 'TOOL';
    case 'all':
      return null;
  }
}

export function mapContentKindToPublicType(
  kind: SearchContentKind,
): Exclude<SearchTypeFilter, 'all'> {
  switch (kind) {
    case 'ARTICLE':
      return 'article';
    case 'CONCEPT':
      return 'concept';
    case 'GUIDE':
      return 'guide';
    case 'TOOL':
      return 'tool';
  }
}

export function buildSearchAliasesText(params: {
  slug: string;
  title: string;
  summary?: string | null;
  explicitAliases?: readonly string[];
}): string {
  const normalizedTitle = normalizeSearchText(params.title);
  const normalizedSlug = normalizeSearchText(params.slug);
  const normalizedSummary = normalizeSearchText(params.summary ?? '');
  const haystack = `${normalizedTitle} ${normalizedSlug} ${normalizedSummary}`.trim();

  const aliasTokens = new Set<string>();
  if (normalizedSlug) {
    aliasTokens.add(normalizedSlug);
  }

  for (const explicit of params.explicitAliases ?? []) {
    const normalized = normalizeSearchText(explicit);
    if (normalized) {
      aliasTokens.add(normalized);
    }
  }

  const haystackWords = new Set(haystack.split(' ').filter(Boolean));
  for (const group of EDITORIAL_SYNONYM_GROUPS) {
    const matchesGroup = group.some((term) => {
      if (term.includes(' ')) {
        return haystack.includes(term);
      }
      return haystackWords.has(term);
    });
    if (matchesGroup) {
      for (const synonym of group) {
        aliasTokens.add(synonym);
      }
    }
  }

  return Array.from(aliasTokens).join(' ');
}

export function buildSearchTokens(normalizedQuery: string): string[] {
  if (!normalizedQuery) return [];
  return Array.from(new Set(normalizedQuery.split(' ').filter(Boolean)));
}
