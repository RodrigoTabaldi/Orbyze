import type { Metadata } from 'next';
import Link from 'next/link';
import { ARTICLE_TYPE_VALUES, type ArticleType } from '@orbyze/contracts';
import { AppShell } from '@/components/orbyze/AppShell';
import { ArticleCard, formatUtcDatePtBr } from '@/components/orbyze/ArticleCard';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { OrbitalAccentLines } from '@/components/orbyze/BrandMark';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { fetchPublicNewsSelection, fetchPublishedArticles } from '@/lib/api-client';
import {
  ARTICLE_TYPE_LABELS,
  RADAR_TOPIC_FILTERS,
  RADAR_TYPE_FILTERS,
  buildCanonicalUrl,
  buildRadarHref,
  resolveNewsDestination,
  splitFeaturedArticle,
} from '@/lib/radar-helpers';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Orbyze Radar — Notícias, análises e guias editoriais de IA',
  description:
    'Acompanhe o que mudou em inteligência artificial com fontes primárias verificáveis, limites concretos e aplicação prática em português.',
  alternates: {
    canonical: buildCanonicalUrl('/radar'),
  },
  openGraph: {
    title: 'Orbyze Radar — Notícias, análises e guias editoriais de IA',
    description:
      'Notícias, análises e guias editoriais de IA em português com fontes verificadas e teste prático sugerido.',
    url: buildCanonicalUrl('/radar'),
    type: 'website',
    locale: 'pt_BR',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Orbyze Radar — Notícias, análises e guias editoriais de IA',
    description: 'Entenda o que mudou em IA, confira a fonte primária e teste na prática.',
  },
};

interface RadarPageProps {
  searchParams?: Promise<{
    topic?: string;
    type?: string;
    cursor?: string;
  }>;
}

function parseArticleTypeParam(raw: string | undefined): ArticleType | undefined {
  if (!raw) {
    return undefined;
  }
  const normalized = raw.trim().toLowerCase();
  if ((ARTICLE_TYPE_VALUES as readonly string[]).includes(normalized)) {
    return normalized as ArticleType;
  }
  return undefined;
}

export default async function RadarPage({ searchParams }: RadarPageProps) {
  const params = searchParams ? await searchParams : {};
  const activeTopic = params.topic?.trim().toLowerCase() || undefined;
  const activeType = parseArticleTypeParam(params.type);
  const activeCursor = params.cursor?.trim() || undefined;

  const isCuratedNewsView = activeType === 'news';
  const selectionResponse = isCuratedNewsView
    ? await fetchPublicNewsSelection({
        limit: 50,
        topic: activeTopic,
        cursor: activeCursor,
      })
    : null;

  const articlesResponse = !isCuratedNewsView
    ? await fetchPublishedArticles({
        limit: 12,
        topic: activeTopic,
        type: activeType,
        cursor: activeCursor,
      })
    : null;

  const items = isCuratedNewsView
    ? selectionResponse && selectionResponse.result.ok
      ? selectionResponse.result.data.items.map((item) => ({
          id: item.contentId,
          slug: item.slug,
          type: 'news' as const,
          featured: item.homeRank !== null,
          title: item.title,
          summary: item.summary,
          topic: item.topic,
          readingMinutes: item.readingMinutes,
          eventDate: item.eventDate,
          publishedAt: item.publishedAt,
          reviewedAt: item.reviewedAt,
          sourceLabel: item.sourceLabel,
          sourceUrl: item.sourceUrl,
          imageUrl: item.imageUrl,
          imageAlt: item.imageAlt,
          imageAuthorized: item.imageAuthorized,
          homeRank: item.homeRank,
          selectionRank: item.selectionRank,
        }))
      : []
    : articlesResponse && articlesResponse.result.ok
      ? articlesResponse.result.data.items.map((item) => ({
          ...item,
          sourceUrl: null as string | null,
        }))
      : [];

  const nextCursor = isCuratedNewsView
    ? selectionResponse && selectionResponse.result.ok
      ? selectionResponse.result.data.nextCursor
      : null
    : articlesResponse && articlesResponse.result.ok
      ? articlesResponse.result.data.nextCursor
      : null;

  const { featured, remaining } = splitFeaturedArticle(items, Boolean(activeCursor));

  const apiOk = isCuratedNewsView
    ? Boolean(selectionResponse?.result.ok)
    : Boolean(articlesResponse?.result.ok);
  const apiErrorMessage = isCuratedNewsView
    ? selectionResponse && !selectionResponse.result.ok
      ? selectionResponse.result.errorMessage
      : 'Tente recarregar a página em instantes.'
    : articlesResponse && !articlesResponse.result.ok
      ? articlesResponse.result.errorMessage
      : 'Tente recarregar a página em instantes.';

  const status = !apiOk ? 'error' : items.length === 0 ? 'empty' : 'success';

  const hasActiveFilters = Boolean(activeTopic || activeType || activeCursor);

  return (
    <AppShell sectionTitle="Radar" currentPathOverride="/radar">
      <div className="space-y-10">
        {/* Cabeçalho editorial do Radar */}
        <header className="border-b border-[#D9D9D9] pb-8">
          <p className="font-mono-label text-xs font-medium uppercase tracking-widest text-[#595959]">
            ORBYZE RADAR / ENTRADA EDITORIAL
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-[#000000] sm:text-5xl">
            Entenda o que mudou em IA e confira a fonte.
          </h1>
          <p className="orbyze-prose mt-4 text-[#595959]">
            Cada publicação organiza contexto, mudança, efeito prático, limites concretos e um teste
            sugerido. Análises são identificadas explicitamente como análises, com datas em UTC.
          </p>

          {/* Filtros persistidos na URL (preservam seleção ao voltar pelo navegador) */}
          <div className="mt-6 space-y-3">
            <nav aria-label="Filtrar Radar por tema" className="flex flex-wrap items-center gap-2">
              <span className="font-mono-label mr-1 text-xs uppercase text-[#595959]">Tema:</span>
              {RADAR_TOPIC_FILTERS.map((filter) => {
                const selected = activeTopic === filter.value;
                return (
                  <Link
                    key={filter.label}
                    href={buildRadarHref({ topic: filter.value, type: activeType })}
                    aria-current={selected ? 'true' : undefined}
                    className={
                      selected
                        ? 'font-mono-label inline-flex min-h-[40px] items-center rounded-full bg-[#000000] px-4 py-1.5 text-xs font-medium uppercase text-[#FFFFFF]'
                        : 'font-mono-label inline-flex min-h-[40px] items-center rounded-full border border-[#D9D9D9] bg-[#FFFFFF] px-4 py-1.5 text-xs font-medium uppercase text-[#000000] hover:border-[#000000]'
                    }
                  >
                    {filter.label}
                  </Link>
                );
              })}
            </nav>

            <nav aria-label="Filtrar Radar por tipo" className="flex flex-wrap items-center gap-2">
              <span className="font-mono-label mr-1 text-xs uppercase text-[#595959]">Tipo:</span>
              {RADAR_TYPE_FILTERS.map((filter) => {
                const selected = activeType === filter.value;
                return (
                  <Link
                    key={filter.label}
                    href={buildRadarHref({ topic: activeTopic, type: filter.value })}
                    aria-current={selected ? 'true' : undefined}
                    className={
                      selected
                        ? 'font-mono-label inline-flex min-h-[40px] items-center rounded-full bg-[#000000] px-4 py-1.5 text-xs font-medium uppercase text-[#FFFFFF]'
                        : 'font-mono-label inline-flex min-h-[40px] items-center rounded-full border border-[#D9D9D9] bg-[#FFFFFF] px-4 py-1.5 text-xs font-medium uppercase text-[#000000] hover:border-[#000000]'
                    }
                  >
                    {filter.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>

        <AsyncState
          status={status}
          emptyTitle="Nenhuma publicação encontrada para este filtro"
          emptyDescription="Não há artigos publicados que combinem o tema e o tipo escolhidos. Limpe os filtros para ver todo o Radar."
          emptyAction={
            hasActiveFilters ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/radar">Ver todo o Radar</Link>
              </Button>
            ) : undefined
          }
          errorTitle="Não foi possível carregar o Orbyze Radar"
          errorDescription={apiErrorMessage}
          skeletonCount={3}
        >
          <div className="space-y-10">
            {/* Destaque editorial único (sem carrossel automático e sem repetir abaixo) */}
            {featured ? (
              <section
                aria-labelledby="radar-destaque-titulo"
                data-testid="radar-featured-article"
                data-contrast="dark"
                className="orbyze-surface-dark relative overflow-hidden rounded-2xl bg-[#000000] p-6 text-[#FFFFFF] sm:p-10"
              >
                <OrbitalAccentLines className="absolute -bottom-24 -right-20 h-80 w-80 text-[#FFFFFF]" />
                <div className="relative z-10 max-w-3xl space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="inverted">
                      DESTAQUE · {ARTICLE_TYPE_LABELS[featured.type]}
                    </Badge>
                    {featured.topic ? <Badge variant="inverted">{featured.topic}</Badge> : null}
                    {featured.readingMinutes !== null ? (
                      <span className="font-mono-label text-xs text-[#F2F2F2]/80">
                        {featured.readingMinutes} MIN DE LEITURA
                      </span>
                    ) : null}
                  </div>

                  <h2
                    id="radar-destaque-titulo"
                    className="text-2xl font-bold leading-tight text-[#FFFFFF] sm:text-4xl"
                  >
                    {(() => {
                      const featuredDest = resolveNewsDestination(
                        featured.slug,
                        featured.sourceUrl,
                      );
                      return featuredDest.external ? (
                        <a
                          href={featuredDest.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline hover:underline-offset-4"
                        >
                          {featured.title}
                        </a>
                      ) : (
                        <Link
                          href={featuredDest.href}
                          className="hover:underline hover:underline-offset-4"
                        >
                          {featured.title}
                        </Link>
                      );
                    })()}
                  </h2>

                  {featured.summary ? (
                    <p className="max-w-[65ch] text-base leading-relaxed text-[#F2F2F2]/85 sm:text-lg">
                      {featured.summary}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-label text-xs text-[#F2F2F2]/75">
                    {featured.type === 'news' && featured.eventDate ? (
                      <span>Fato: {formatUtcDatePtBr(featured.eventDate)}</span>
                    ) : null}
                    <span>Publicado em {formatUtcDatePtBr(featured.publishedAt)} (UTC)</span>
                    {featured.reviewedAt ? (
                      <span>Revisado em {formatUtcDatePtBr(featured.reviewedAt)} (UTC)</span>
                    ) : null}
                  </div>

                  <div className="pt-2">
                    {(() => {
                      const featuredDest = resolveNewsDestination(
                        featured.slug,
                        featured.sourceUrl,
                      );
                      return (
                        <Button asChild variant="inverted" size="md">
                          {featuredDest.external ? (
                            <a href={featuredDest.href} target="_blank" rel="noopener noreferrer">
                              <span>Abrir notícia original</span>
                              <span aria-hidden="true">↗</span>
                            </a>
                          ) : (
                            <Link href={featuredDest.href}>
                              <span>Ler análise completa</span>
                              <span aria-hidden="true">→</span>
                            </Link>
                          )}
                        </Button>
                      );
                    })()}
                  </div>
                </div>
              </section>
            ) : null}

            {/* Demais artigos (sem repetir o destaque) */}
            {remaining.length > 0 ? (
              <section aria-labelledby="radar-lista-titulo" className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="radar-lista-titulo" className="text-xl font-bold text-[#000000]">
                    {featured ? 'Mais publicações do Radar' : 'Publicações do Radar'}
                  </h2>
                  <span className="font-mono-label text-xs text-[#595959]">
                    {items.length} publicação(ões) nesta página
                  </span>
                </div>

                <ul
                  data-testid="radar-articles-list"
                  className="grid grid-cols-1 gap-4 md:grid-cols-2"
                >
                  {remaining.map((article) => {
                    const dest = resolveNewsDestination(article.slug, article.sourceUrl);
                    return (
                      <li key={article.id}>
                        <ArticleCard
                          article={article}
                          href={dest.href}
                          external={dest.external}
                        />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {/* Paginação por cursor na URL */}
            {activeCursor || nextCursor ? (
              <nav
                aria-label="Paginação do Radar"
                className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D9D9D9] pt-6"
              >
                {activeCursor ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={buildRadarHref({ topic: activeTopic, type: activeType })}>
                      ← Voltar à primeira página
                    </Link>
                  </Button>
                ) : (
                  <span className="font-mono-label text-xs text-[#595959]">Primeira página</span>
                )}

                {nextCursor ? (
                  <Button asChild variant="primary" size="sm">
                    <Link
                      href={buildRadarHref({
                        topic: activeTopic,
                        type: activeType,
                        cursor: nextCursor,
                      })}
                    >
                      Próxima página →
                    </Link>
                  </Button>
                ) : (
                  <span className="font-mono-label text-xs text-[#595959]">Fim da lista</span>
                )}
              </nav>
            ) : null}
          </div>
        </AsyncState>
      </div>
    </AppShell>
  );
}
