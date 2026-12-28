'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createOrbyzePublicClient, type ToolSummary } from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatTriStateLabel } from '@/lib/tools-helpers';

export interface ToolsCatalogClientProps {
  initialTools: ToolSummary[];
  initialFilters: {
    task: string;
    inputLanguage: string;
    free: string;
    q: string;
  };
  initialSelectedSlugs: string[];
}

export function ToolsCatalogClient({
  initialTools,
  initialFilters,
  initialSelectedSlugs,
}: ToolsCatalogClientProps) {
  const router = useRouter();
  const [tools, setTools] = React.useState<ToolSummary[]>(initialTools);
  const [filters, setFilters] = React.useState(initialFilters);
  const [selectedSlugs, setSelectedSlugs] = React.useState<string[]>(
    initialSelectedSlugs.slice(0, 4),
  );
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [selectionWarning, setSelectionWarning] = React.useState<string | null>(null);

  const client = React.useMemo(() => createOrbyzePublicClient({ baseUrl: '' }), []);

  async function runFilterQuery(nextFilters: typeof filters) {
    setIsLoading(true);
    setErrorMsg(null);

    const params = new URLSearchParams();
    if (nextFilters.task) params.set('task', nextFilters.task);
    if (nextFilters.inputLanguage) params.set('inputLanguage', nextFilters.inputLanguage);
    if (nextFilters.free) params.set('free', nextFilters.free);
    if (nextFilters.q.trim()) params.set('q', nextFilters.q.trim());
    if (selectedSlugs.length > 0) params.set('selected', selectedSlugs.join(','));

    const qs = params.toString();
    router.replace(qs ? `/tools?${qs}` : '/tools', { scroll: false });

    const res = await client.listPublishedTools({
      task: nextFilters.task || undefined,
      inputLanguage: nextFilters.inputLanguage || undefined,
      free: nextFilters.free === 'true' ? true : undefined,
      q: nextFilters.q.trim() || undefined,
    });

    setIsLoading(false);
    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }
    setTools(res.data.items);
  }

  function handleApplyFilters(e: React.FormEvent) {
    e.preventDefault();
    void runFilterQuery(filters);
  }

  function handleClearFilters() {
    const empty = { task: '', inputLanguage: '', free: '', q: '' };
    setFilters(empty);
    // Preserva explicitamente selectedSlugs ao limpar filtros (T1)
    void runFilterQuery(empty);
  }

  function toggleSelection(slug: string) {
    setSelectionWarning(null);
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((item) => item !== slug);
      }
      if (prev.length >= 4) {
        setSelectionWarning('Você pode comparar no máximo 4 ferramentas ao mesmo tempo.');
        return prev;
      }
      return [...prev, slug];
    });
  }

  const canCompare = selectedSlugs.length >= 2 && selectedSlugs.length <= 4;
  const compareHref = `/tools/comparar?slugs=${encodeURIComponent(selectedSlugs.join(','))}`;

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <form onSubmit={handleApplyFilters} className="grid gap-4 md:grid-cols-4">
          <div>
            <label htmlFor="tool-task" className="block text-xs font-bold text-[#000000]">
              Tarefa
            </label>
            <select
              id="tool-task"
              value={filters.task}
              onChange={(e) => setFilters((f) => ({ ...f, task: e.target.value }))}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-3 text-sm"
            >
              <option value="">Todas as tarefas</option>
              <option value="atas">Resumir reuniões / atas</option>
              <option value="documentos">Consultar documentos</option>
              <option value="estudar">Estudar com fontes</option>
              <option value="programar">Programar / API</option>
            </select>
          </div>

          <div>
            <label htmlFor="tool-lang" className="block text-xs font-bold text-[#000000]">
              Idioma de entrada
            </label>
            <select
              id="tool-lang"
              value={filters.inputLanguage}
              onChange={(e) => setFilters((f) => ({ ...f, inputLanguage: e.target.value }))}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-3 text-sm"
            >
              <option value="">Qualquer idioma</option>
              <option value="pt">Aceita conteúdo em português</option>
            </select>
          </div>

          <div>
            <label htmlFor="tool-free" className="block text-xs font-bold text-[#000000]">
              Plano gratuito
            </label>
            <select
              id="tool-free"
              value={filters.free}
              onChange={(e) => setFilters((f) => ({ ...f, free: e.target.value }))}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-3 text-sm"
            >
              <option value="">Todos os planos</option>
              <option value="true">Apenas com plano gratuito confirmado</option>
            </select>
          </div>

          <div className="flex items-end gap-2">
            <Button type="submit" disabled={isLoading} className="flex-1">
              {isLoading ? 'Filtrando...' : 'Aplicar filtros'}
            </Button>
            <Button type="button" variant="outline" onClick={handleClearFilters}>
              Limpar filtros
            </Button>
          </div>
        </form>
      </Card>

      {/* Barra de seleção para comparação */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] px-4 py-3">
        <div className="text-sm text-[#111111]">
          <strong>Comparação ({selectedSlugs.length}/4):</strong>{' '}
          {selectedSlugs.length === 0
            ? 'Selecione de 2 a 4 ferramentas abaixo para comparar lado a lado.'
            : selectedSlugs.join(' · ')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedSlugs.length > 0 ? (
            <Button type="button" variant="ghost" onClick={() => setSelectedSlugs([])}>
              Zerar seleção
            </Button>
          ) : null}
          {canCompare ? (
            <Link
              href={compareHref}
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#000000] px-5 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#242424]"
            >
              Comparar selecionadas ({selectedSlugs.length}) →
            </Link>
          ) : (
            <span className="font-mono-label text-xs text-[#595959]">
              Escolha pelo menos 2 opções
            </span>
          )}
        </div>
      </div>

      {selectionWarning ? (
        <Alert tone="warning" title="Limite de comparação">
          {selectionWarning}
        </Alert>
      ) : null}
      {errorMsg ? (
        <Alert tone="error" title="Erro ao filtrar ferramentas">
          {errorMsg}
        </Alert>
      ) : null}

      {tools.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-base font-bold text-[#000000]">
            Nenhuma ferramenta encontrada para essa combinação de filtros.
          </p>
          <p className="mt-1 text-sm text-[#595959]">
            Limpe os filtros para visualizar todas as fichas cadastradas mantendo sua seleção.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tools.map((tool) => {
            const isSelected = selectedSlugs.includes(tool.slug);
            return (
              <Card key={tool.id} className="flex flex-col justify-between gap-4 p-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-mono-label text-xs uppercase text-[#595959]">
                        {tool.vendor} · {tool.pricingModel}
                      </p>
                      <h2 className="mt-1 text-xl font-bold text-[#000000]">
                        <Link
                          href={`/tools/${tool.slug}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {tool.name}
                        </Link>
                      </h2>
                    </div>
                    {tool.isFictional ? <Badge variant="outline">Demo fictício</Badge> : null}
                  </div>

                  {tool.summary ? <p className="text-sm text-[#242424]">{tool.summary}</p> : null}

                  <dl className="grid grid-cols-2 gap-2 border-t border-[#D9D9D9] pt-3 text-xs">
                    <div>
                      <dt className="text-[#595959]">Plano gratuito</dt>
                      <dd className="font-bold text-[#000000]">
                        {formatTriStateLabel(tool.freeTier)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#595959]">Entrada em português</dt>
                      <dd className="font-bold text-[#000000]">
                        {formatTriStateLabel(tool.inputPortuguese)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#595959]">Interface em português</dt>
                      <dd className="font-bold text-[#000000]">
                        {formatTriStateLabel(tool.interfacePortuguese)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#595959]">Disponibilidade de API</dt>
                      <dd className="font-bold text-[#000000]">
                        {formatTriStateLabel(tool.apiAvailable)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D9D9D9] pt-3">
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-bold text-[#000000]">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelection(tool.slug)}
                      className="h-4 w-4 accent-[#000000]"
                    />
                    {isSelected ? 'Selecionada para comparar' : 'Selecionar para comparar'}
                  </label>

                  <Link
                    href={`/tools/${tool.slug}`}
                    className="inline-flex min-h-[36px] items-center rounded-full border border-[#000000] px-4 py-1 text-xs font-bold text-[#000000] hover:bg-[#F2F2F2]"
                  >
                    Ver ficha →
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
