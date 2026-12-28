'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ConceptDetailResponse, ConceptGraphResponse } from '@orbyze/contracts';
import { ConceptDetailPanel } from './ConceptDetailPanel';

const AtlasFlowCanvas = dynamic(() => import('./AtlasFlowCanvas'), {
  ssr: false,
  loading: () => (
    <div
      aria-busy="true"
      className="flex h-[480px] items-center justify-center rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-6 text-sm text-[#595959]"
    >
      Carregando mapa interativo de conceitos…
    </div>
  ),
});

export interface AtlasWorkspaceProps {
  graph: ConceptGraphResponse;
  selectedDetail: ConceptDetailResponse;
  initialQuery: string;
  initialViewMode: 'list' | 'map' | 'auto';
}

export function AtlasWorkspace({
  graph,
  selectedDetail,
  initialQuery,
  initialViewMode,
}: AtlasWorkspaceProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState(initialQuery);
  const [viewMode, setViewMode] = React.useState<'list' | 'map'>(() => {
    if (initialViewMode === 'list' || initialViewMode === 'map') {
      return initialViewMode;
    }
    return 'list';
  });

  // Em telas largas (>= 1024px) com modo automático, habilita o mapa sob demanda sem bloquear a lista no celular.
  React.useEffect(() => {
    if (initialViewMode !== 'auto') {
      return;
    }
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setViewMode('map');
    }
  }, [initialViewMode]);

  const normalizedSearch = query
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const matchedSlugs = React.useMemo(() => {
    if (!normalizedSearch) {
      return graph.nodes.map((n) => n.slug);
    }
    return graph.nodes
      .filter((node) =>
        node.normalizedAliases.some(
          (alias) => alias.includes(normalizedSearch) || normalizedSearch.includes(alias),
        ),
      )
      .map((node) => node.slug);
  }, [graph.nodes, normalizedSearch]);

  const matchedSet = React.useMemo(() => new Set(matchedSlugs), [matchedSlugs]);

  const handleSelectConcept = React.useCallback(
    (slug: string) => {
      const qs = new URLSearchParams();
      if (query.trim()) {
        qs.set('q', query.trim());
      }
      if (initialViewMode === 'list' || viewMode === 'list') {
        qs.set('modo', 'lista');
      }
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      router.push(`/atlas/${encodeURIComponent(slug)}${suffix}`, { scroll: false });
    },
    [query, initialViewMode, viewMode, router],
  );

  const handleSearchSubmit = React.useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      const targetSlug = matchedSlugs[0] ?? selectedDetail.slug;
      const qs = new URLSearchParams();
      if (query.trim()) {
        qs.set('q', query.trim());
      }
      if (viewMode === 'list') {
        qs.set('modo', 'lista');
      }
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      router.push(`/atlas/${encodeURIComponent(targetSlug)}${suffix}`, { scroll: false });
    },
    [matchedSlugs, selectedDetail.slug, query, viewMode, router],
  );

  const buildNodeHref = (slug: string) => {
    const qs = new URLSearchParams();
    if (query.trim()) {
      qs.set('q', query.trim());
    }
    if (viewMode === 'list') {
      qs.set('modo', 'lista');
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return `/atlas/${encodeURIComponent(slug)}${suffix}`;
  };

  return (
    <div className="space-y-6">
      {/* Barra de busca por sinônimo e alternância Lista <-> Mapa */}
      <div className="flex flex-col gap-4 rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4 lg:flex-row lg:items-center lg:justify-between">
        <form
          action="/atlas"
          method="get"
          onSubmit={handleSearchSubmit}
          className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
        >
          <label htmlFor="atlas-busca" className="sr-only">
            Buscar conceito ou sinônimo no Atlas
          </label>
          <input
            id="atlas-busca"
            name="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar conceito ou sinônimo (ex.: geração aumentada, prompt, RAG)…"
            className="min-h-[44px] flex-1 rounded-lg border border-[#000000] bg-[#FFFFFF] px-3.5 text-sm text-[#000000] placeholder:text-[#595959]"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-full bg-[#000000] px-5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424]"
          >
            Abrir conceito
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={viewMode === 'list'}
            onClick={() => setViewMode('list')}
            className={
              viewMode === 'list'
                ? 'font-mono-label min-h-[44px] rounded-full bg-[#000000] px-4 text-xs font-bold uppercase text-[#FFFFFF]'
                : 'font-mono-label min-h-[44px] rounded-full border border-[#000000] bg-[#FFFFFF] px-4 text-xs font-bold uppercase text-[#000000]'
            }
          >
            Lista semântica
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'map'}
            onClick={() => setViewMode('map')}
            className={
              viewMode === 'map'
                ? 'font-mono-label min-h-[44px] rounded-full bg-[#000000] px-4 text-xs font-bold uppercase text-[#FFFFFF]'
                : 'font-mono-label min-h-[44px] rounded-full border border-[#000000] bg-[#FFFFFF] px-4 text-xs font-bold uppercase text-[#000000]'
            }
          >
            Mapa interativo
          </button>
        </div>
      </div>

      {/* Grade 12 colunas: esquerda mapa/lista, direita painel de definição */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <section aria-label="Conceitos do Atlas" className="space-y-4 lg:col-span-5">
          {viewMode === 'map' ? (
            <AtlasFlowCanvas
              graphVersion={graph.graphVersion}
              nodes={graph.nodes}
              edges={graph.edges}
              activeSlug={selectedDetail.slug}
              matchedSlugs={matchedSlugs}
              hasSearchQuery={Boolean(normalizedSearch)}
              onSelectConcept={handleSelectConcept}
            />
          ) : null}

          {/* Lista semântica: visível no modo lista e sempre disponível sem JS via SSR */}
          <div className={viewMode === 'map' ? 'hidden' : 'block'}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
                CONCEITOS CONECTADOS ({graph.nodes.length})
              </h2>
              <span className="font-mono-label text-xs text-[#595959]">
                {graph.connected ? 'Grafo conectado' : 'Parcial'}
              </span>
            </div>

            {matchedSlugs.length === 0 ? (
              <div className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4 text-sm text-[#595959]">
                Nenhum conceito encontrado para “{query}”. Limpe o filtro para ver os seis termos.
              </div>
            ) : null}

            <ul className="space-y-3">
              {graph.nodes.map((node) => {
                const isSelected = node.slug === selectedDetail.slug;
                const isMatch = matchedSet.has(node.slug);
                if (normalizedSearch && !isMatch) {
                  return null;
                }

                const incomingPrereqs = graph.edges.filter(
                  (e) => e.kind === 'PREREQUISITE' && e.toSlug === node.slug,
                );
                const relatedEdges = graph.edges.filter(
                  (e) =>
                    e.kind === 'RELATED' && (e.fromSlug === node.slug || e.toSlug === node.slug),
                );

                return (
                  <li key={node.id}>
                    <Link
                      href={buildNodeHref(node.slug)}
                      aria-current={isSelected ? 'page' : undefined}
                      className={`block rounded-xl border p-4 transition-colors ${
                        isSelected
                          ? 'border-2 border-[#000000] bg-[#000000] text-[#FFFFFF]'
                          : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#000000] hover:border-[#000000]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono-label text-xs uppercase ${
                            isSelected ? 'text-[#D9D9D9]' : 'text-[#595959]'
                          }`}
                        >
                          {node.topic ?? 'conceito'}
                        </span>
                        <span
                          className={`font-mono-label text-xs ${
                            isSelected ? 'text-[#D9D9D9]' : 'text-[#595959]'
                          }`}
                        >
                          {incomingPrereqs.length > 0
                            ? `${incomingPrereqs.length} pré-requisito(s)`
                            : 'conceito de base'}
                        </span>
                      </div>
                      <p className="mt-1 text-lg font-bold">{node.title}</p>
                      <p
                        className={`mt-1 text-sm ${
                          isSelected ? 'text-[#F2F2F2]' : 'text-[#595959]'
                        }`}
                      >
                        {node.summary}
                      </p>
                      {relatedEdges.length > 0 ? (
                        <p
                          className={`font-mono-label mt-2 text-xs ${
                            isSelected ? 'text-[#D9D9D9]' : 'text-[#595959]'
                          }`}
                        >
                          Relacionado a:{' '}
                          {relatedEdges
                            .map((e) => (e.fromSlug === node.slug ? e.toSlug : e.fromSlug))
                            .join(', ')}
                        </p>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <div className="lg:col-span-7">
          <ConceptDetailPanel detail={selectedDetail} />
        </div>
      </div>
    </div>
  );
}
