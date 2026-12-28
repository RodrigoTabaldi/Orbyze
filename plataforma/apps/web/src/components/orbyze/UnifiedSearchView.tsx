'use client';

import type { UnifiedSearchItem, UnifiedSearchResponse } from '@orbyze/contracts';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type SearchTypeFilter = 'all' | 'article' | 'concept' | 'guide' | 'tool';

const TYPE_OPTIONS: ReadonlyArray<{ value: SearchTypeFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'article', label: 'Artigos' },
  { value: 'concept', label: 'Conceitos' },
  { value: 'guide', label: 'Guias' },
  { value: 'tool', label: 'Ferramentas' },
];

const KIND_LABELS: Record<UnifiedSearchItem['kind'], string> = {
  article: 'Radar · Artigo',
  concept: 'Atlas · Conceito',
  guide: 'Academy · Guia',
  tool: 'Tools · Ferramenta',
};

const MAX_QUERY_LENGTH = 100;

function normalizeTypeParam(raw: string | null | undefined): SearchTypeFilter {
  if (raw === 'article' || raw === 'concept' || raw === 'guide' || raw === 'tool') {
    return raw;
  }
  return 'all';
}

function buildSearchUrl(params: {
  q: string;
  type: SearchTypeFilter;
  cursor?: string | null;
}): string {
  const sp = new URLSearchParams();
  const trimmed = params.q.trim().slice(0, MAX_QUERY_LENGTH);
  if (trimmed) sp.set('q', trimmed);
  if (params.type !== 'all') sp.set('type', params.type);
  if (params.cursor) sp.set('cursor', params.cursor);
  const qs = sp.toString();
  return qs ? `/buscar?${qs}` : '/buscar';
}

export interface UnifiedSearchViewProps {
  initialQuery: string;
  initialType: SearchTypeFilter;
  initialCursor: string | null;
  initialData: UnifiedSearchResponse;
  initialError?: string | null;
}

export function UnifiedSearchView({
  initialQuery,
  initialType,
  initialCursor,
  initialData,
  initialError = null,
}: UnifiedSearchViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeType, setActiveType] = useState<SearchTypeFilter>(initialType);
  const [items, setItems] = useState<UnifiedSearchItem[]>(initialData.items);
  const [nextCursor, setNextCursor] = useState<string | null>(initialData.nextCursor);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastFetchedKeyRef = useRef(`${initialQuery.trim()}|${initialType}|${initialCursor ?? ''}`);
  const skipNextDebounceRef = useRef(false);

  const runSearch = useCallback(
    async (params: {
      q: string;
      type: SearchTypeFilter;
      cursor?: string | null;
      syncUrlMode?: 'push' | 'replace' | 'none';
    }) => {
      const trimmed = params.q.trim().slice(0, MAX_QUERY_LENGTH);
      const key = `${trimmed}|${params.type}|${params.cursor ?? ''}`;
      lastFetchedKeyRef.current = key;

      if (params.syncUrlMode === 'push') {
        router.push(buildSearchUrl({ q: trimmed, type: params.type, cursor: params.cursor }));
      } else if (params.syncUrlMode === 'replace') {
        router.replace(buildSearchUrl({ q: trimmed, type: params.type, cursor: params.cursor }));
      }

      abortControllerRef.current?.abort();

      if (!trimmed) {
        requestSeqRef.current += 1;
        lastFetchedKeyRef.current = key;
        setItems([]);
        setNextCursor(null);
        setLoading(false);
        setErrorMessage(null);
        setHighlightedIndex(-1);
        return;
      }

      const seq = ++requestSeqRef.current;
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLoading(true);
      setErrorMessage(null);

      try {
        const apiParams = new URLSearchParams();
        apiParams.set('q', trimmed);
        if (params.type !== 'all') apiParams.set('type', params.type);
        if (params.cursor) apiParams.set('cursor', params.cursor);

        const response = await fetch(`/api/v1/search?${apiParams.toString()}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (seq !== requestSeqRef.current) {
          return;
        }

        if (!response.ok) {
          setErrorMessage('Não foi possível carregar os resultados agora. Tente novamente.');
          setLoading(false);
          return;
        }

        const payload = (await response.json()) as UnifiedSearchResponse;
        if (seq !== requestSeqRef.current) {
          return;
        }

        lastFetchedKeyRef.current = key;
        setItems(payload.items ?? []);
        setNextCursor(payload.nextCursor ?? null);
        setHighlightedIndex(-1);
        setLoading(false);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
        if (seq !== requestSeqRef.current) {
          return;
        }
        setErrorMessage('Falha de rede ao consultar a busca unificada.');
        setLoading(false);
      }
    },
    [router],
  );

  // Sync browser Back/Forward URL changes back into state and fetch
  useEffect(() => {
    const urlQ = (searchParams.get('q') ?? '').slice(0, MAX_QUERY_LENGTH);
    const urlType = normalizeTypeParam(searchParams.get('type'));
    const urlCursor = searchParams.get('cursor');
    const urlKey = `${urlQ.trim()}|${urlType}|${urlCursor ?? ''}`;

    if (urlKey !== lastFetchedKeyRef.current) {
      skipNextDebounceRef.current = true;
      setQueryInput(urlQ);
      setActiveType(urlType);
      void runSearch({ q: urlQ, type: urlType, cursor: urlCursor, syncUrlMode: 'none' });
    }
  }, [searchParams, runSearch]);

  // Debounced live search (250ms) with stale-response cancellation
  useEffect(() => {
    if (skipNextDebounceRef.current) {
      skipNextDebounceRef.current = false;
      return;
    }

    const trimmed = queryInput.trim().slice(0, MAX_QUERY_LENGTH);
    const currentKey = `${trimmed}|${activeType}|`;
    if (currentKey === lastFetchedKeyRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      void runSearch({ q: trimmed, type: activeType, cursor: null, syncUrlMode: 'replace' });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [queryInput, activeType, runSearch]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    skipNextDebounceRef.current = true;
    void runSearch({ q: queryInput, type: activeType, cursor: null, syncUrlMode: 'push' });
  };

  const handleTypeChange = (nextType: SearchTypeFilter) => {
    skipNextDebounceRef.current = true;
    setActiveType(nextType);
    void runSearch({ q: queryInput, type: nextType, cursor: null, syncUrlMode: 'push' });
  };

  const handleClearFilters = () => {
    skipNextDebounceRef.current = true;
    setQueryInput('');
    setActiveType('all');
    void runSearch({ q: '', type: 'all', cursor: null, syncUrlMode: 'push' });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (items.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % items.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
    } else if (event.key === 'Enter' && highlightedIndex >= 0 && items[highlightedIndex]) {
      event.preventDefault();
      router.push(items[highlightedIndex].url);
    } else if (event.key === 'Escape') {
      setHighlightedIndex(-1);
    }
  };

  const trimmedQuery = queryInput.trim();

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label="Busca unificada na Orbyze"
        className="rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-4 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Input
              type="search"
              name="q"
              value={queryInput}
              maxLength={MAX_QUERY_LENGTH}
              onChange={(e) => setQueryInput(e.target.value.slice(0, MAX_QUERY_LENGTH))}
              onKeyDown={handleKeyDown}
              label="Buscar na Orbyze"
              placeholder="Ex.: RAG, reunião, ata, alucinação..."
              aria-label="Buscar conteúdo publicado"
            />
          </div>
          <Button type="submit" variant="primary" className="min-h-[44px] w-full sm:w-auto">
            Buscar
          </Button>
        </div>

        <div
          className="mt-4 flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Filtrar por tipo de conteúdo"
        >
          {TYPE_OPTIONS.map((opt) => {
            const selected = activeType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleTypeChange(opt.value)}
                className={`min-h-[40px] rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                  selected
                    ? 'border-[#000000] bg-[#000000] text-[#FFFFFF]'
                    : 'border-[#D9D9D9] bg-[#F2F2F2] text-[#000000] hover:border-[#000000]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </form>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#000000] bg-[#F2F2F2] p-5 text-sm text-[#000000]"
        >
          {errorMessage}
        </div>
      ) : null}

      {loading ? (
        <div aria-live="polite" className="space-y-3">
          <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
            Buscando conteúdos publicados...
          </p>
          <div className="h-24 animate-pulse rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2]" />
          <div className="h-24 animate-pulse rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2]" />
        </div>
      ) : !trimmedQuery ? (
        <div className="rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-6">
          <h2 className="text-lg font-bold text-[#000000]">
            Pesquise por artigos, conceitos, guias ou ferramentas
          </h2>
          <p className="mt-2 text-sm text-[#595959]">
            A busca reconhece acentos e sinônimos editoriais em português. Experimente termos como{' '}
            <button
              type="button"
              onClick={() => {
                setQueryInput('RAG');
              }}
              className="font-semibold underline underline-offset-4"
            >
              RAG
            </button>
            ,{' '}
            <button
              type="button"
              onClick={() => {
                setQueryInput('reunião');
              }}
              className="font-semibold underline underline-offset-4"
            >
              reunião
            </button>{' '}
            ou{' '}
            <button
              type="button"
              onClick={() => {
                setQueryInput('atlas');
              }}
              className="font-semibold underline underline-offset-4"
            >
              atlas
            </button>
            .
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-6">
          <h2 className="text-lg font-bold text-[#000000]">
            Nenhum conteúdo encontrado para &ldquo;{trimmedQuery}&rdquo;
          </h2>
          <p className="mt-2 text-sm text-[#595959]">
            Tente simplificar os termos, remover filtros de tipo ou explorar os conceitos no Atlas.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button type="button" variant="secondary" onClick={handleClearFilters}>
              Limpar filtros
            </Button>
            <Link
              href="/atlas"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#000000] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#000000] transition-colors hover:bg-[#000000] hover:text-[#FFFFFF]"
            >
              Abrir Orbyze Atlas
            </Link>
          </div>
        </div>
      ) : (
        <section aria-label="Resultados da busca" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
              {items.length} {items.length === 1 ? 'resultado' : 'resultados'} nesta página
            </p>
          </div>

          <ul className="space-y-3">
            {items.map((item, idx) => {
              const isHighlighted = idx === highlightedIndex;
              return (
                <li key={item.id}>
                  <Link
                    href={item.url}
                    className={`block rounded-2xl border p-5 transition-colors ${
                      isHighlighted
                        ? 'border-[#000000] bg-[#F2F2F2]'
                        : 'border-[#D9D9D9] bg-[#FFFFFF] hover:border-[#000000]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{KIND_LABELS[item.kind]}</Badge>
                      {item.exactMatch ? (
                        <Badge variant="inverted">Correspondência exata</Badge>
                      ) : null}
                      {item.topicSlug ? (
                        <span className="font-mono-label text-xs uppercase text-[#595959]">
                          {item.topicSlug}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-[#000000]">{item.title}</h2>
                    {item.summary ? (
                      <p className="mt-1 text-sm text-[#595959]">{item.summary}</p>
                    ) : null}
                    <p className="font-mono-label mt-3 text-xs text-[#595959]">{item.url}</p>
                  </Link>
                </li>
              );
            })}
          </ul>

          {nextCursor ? (
            <div className="pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  skipNextDebounceRef.current = true;
                  void runSearch({
                    q: queryInput,
                    type: activeType,
                    cursor: nextCursor,
                    syncUrlMode: 'push',
                  });
                }}
              >
                Próxima página
              </Button>
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}
