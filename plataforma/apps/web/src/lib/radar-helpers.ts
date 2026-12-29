import type { ArticleType, PublishedArticleItem } from '@orbyze/contracts';

export const ARTICLE_TYPE_LABELS: Record<ArticleType, string> = {
  news: 'Notícia',
  analysis: 'Análise',
  editorial_guide: 'Guia editorial',
};

export const RADAR_TOPIC_FILTERS = [
  { label: 'Todos os temas', value: undefined },
  { label: 'Trabalho', value: 'trabalho' },
  { label: 'Estudos', value: 'estudos' },
  { label: 'Desenvolvimento', value: 'desenvolvimento' },
] as const;

export const RADAR_TYPE_FILTERS: ReadonlyArray<{ label: string; value: ArticleType | undefined }> =
  [
    { label: 'Todos os tipos', value: undefined },
    { label: 'Notícia', value: 'news' },
    { label: 'Análise', value: 'analysis' },
    { label: 'Guia editorial', value: 'editorial_guide' },
  ];

export function buildRadarHref(params: {
  topic?: string;
  type?: ArticleType;
  cursor?: string;
}): string {
  const qs = new URLSearchParams();
  if (params.topic) {
    qs.set('topic', params.topic);
  }
  if (params.type) {
    qs.set('type', params.type);
  }
  if (params.cursor) {
    qs.set('cursor', params.cursor);
  }
  const queryStr = qs.toString();
  return queryStr ? `/radar?${queryStr}` : '/radar';
}

/**
 * Seleciona uma análise em destaque (sem repetir o item na lista abaixo).
 * Em páginas subsequentes com cursor, nenhum item é destacado novamente.
 */
export function splitFeaturedArticle<T extends PublishedArticleItem>(
  items: readonly T[],
  hasCursor: boolean,
): {
  featured: T | null;
  remaining: T[];
} {
  if (hasCursor || items.length === 0) {
    return { featured: null, remaining: [...items] };
  }

  const featuredIndex =
    items.findIndex((item) => item.featured && item.type === 'analysis') >= 0
      ? items.findIndex((item) => item.featured && item.type === 'analysis')
      : items.findIndex((item) => item.type === 'analysis') >= 0
        ? items.findIndex((item) => item.type === 'analysis')
        : 0;

  const featured = items[featuredIndex] ?? null;
  const remaining = items.filter((_, idx) => idx !== featuredIndex);

  return { featured, remaining };
}

export function buildCanonicalUrl(pathname: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? 'http://127.0.0.1:3000').replace(/\/+$/, '');
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${base}${normalizedPath}`;
}

/**
 * Resolve o destino de uma notícia: prioriza a URL original verificada quando válida (http/https),
 * mantendo fallback seguro para a rota interna do Radar.
 */
export function resolveNewsDestination(
  slug: string,
  sourceUrl?: string | null,
): { href: string; external: boolean } {
  const trimmed = sourceUrl?.trim();
  if (trimmed) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return { href: parsed.toString(), external: true };
      }
    } catch {
      // URL inválida: mantém rota interna
    }
  }
  return { href: `/radar/${slug}`, external: false };
}
