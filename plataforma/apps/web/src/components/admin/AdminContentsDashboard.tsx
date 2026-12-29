'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createOrbyzePublicClient,
  type AdminContentListItem,
  type EditorialPendenciesResponse,
  type EditorialReferencesResponse,
  type ProcessEditorialEventsResponse,
} from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  KIND_LABELS,
  PUBLIC_STATUS_LABELS,
  REVISION_STATE_LABELS,
} from '@/lib/admin-editorial-shared';

export interface AdminContentsDashboardProps {
  initialItems: AdminContentListItem[];
  initialPendencies: EditorialPendenciesResponse | null;
  references: EditorialReferencesResponse;
  initialFilters: {
    kind: string;
    authorId: string;
    status: string;
    workingState: string;
    dateFrom: string;
    dateTo: string;
    q: string;
  };
}

function formatUtcDate(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(parsed);
}

export function AdminContentsDashboard({
  initialItems,
  initialPendencies,
  references,
  initialFilters,
}: AdminContentsDashboardProps) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [pendencies, setPendencies] = React.useState(initialPendencies);
  const [filters, setFilters] = React.useState(initialFilters);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isProcessingEvents, setIsProcessingEvents] = React.useState(false);
  const [eventResult, setEventResult] = React.useState<ProcessEditorialEventsResponse | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const client = React.useMemo(() => createOrbyzePublicClient({ baseUrl: '' }), []);

  async function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) {
      if (v.trim()) {
        params.set(k, v.trim());
      }
    }
    const qs = params.toString();
    router.replace(qs ? `/admin/conteudos?${qs}` : '/admin/conteudos', { scroll: false });

    const res = await client.listAdminContents(filters, { credentials: 'include' });
    setIsLoading(false);
    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }
    setItems(res.data.items);
  }

  async function clearFilters() {
    const empty = {
      kind: '',
      authorId: '',
      status: '',
      workingState: '',
      dateFrom: '',
      dateTo: '',
      q: '',
    };
    setFilters(empty);
    router.replace('/admin/conteudos', { scroll: false });
    setIsLoading(true);
    const res = await client.listAdminContents({}, { credentials: 'include' });
    setIsLoading(false);
    if (res.ok) {
      setItems(res.data.items);
    }
  }

  async function handleProcessEvents(includeFailed = true) {
    setIsProcessingEvents(true);
    setErrorMsg(null);
    const res = await client.processEditorialEvents({ includeFailed }, { credentials: 'include' });
    if (!res.ok) {
      setIsProcessingEvents(false);
      setErrorMsg(res.errorMessage);
      return;
    }
    setEventResult(res.data);
    const pendRes = await client.getEditorialPendencies({ credentials: 'include' });
    if (pendRes.ok) {
      setPendencies(pendRes.data);
    }
    setIsProcessingEvents(false);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#D9D9D9] pb-6 md:flex-row md:items-end">
        <div>
          <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
            ORBYZE / PAINEL EDITORIAL
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#000000]">
            Conteúdos e revisões
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#595959]">
            Compare a versão pública vigente com a revisão de trabalho lado a lado. Nenhuma edição
            altera o conteúdo público antes da aprovação e publicação transacional.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/radar"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[#000000] px-5 py-2 text-sm font-bold text-[#000000] hover:bg-[#F5F5F5]"
          >
            Revisão do Radar
          </Link>
          <Link
            href="/admin/conteudos/novo?kind=ARTICLE"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#000000] px-5 py-2 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
          >
            + Novo conteúdo
          </Link>
        </div>
      </div>

      {pendencies ? (
        <section
          aria-label="Resumo de pendências editoriais"
          className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6"
        >
          <Card className="p-4">
            <p className="font-mono-label text-xs uppercase text-[#595959]">Rascunhos</p>
            <p className="mt-1 text-2xl font-bold text-[#000000]">
              {pendencies.counts.draftsInProgress}
            </p>
          </Card>
          <Card className="p-4">
            <p className="font-mono-label text-xs uppercase text-[#595959]">Em revisão</p>
            <p className="mt-1 text-2xl font-bold text-[#000000]">
              {pendencies.counts.awaitingReview}
            </p>
          </Card>
          <Card className="p-4">
            <p className="font-mono-label text-xs uppercase text-[#595959]">Pub. com rascunho</p>
            <p className="mt-1 text-2xl font-bold text-[#000000]">
              {pendencies.counts.publishedWithNewDraft}
            </p>
          </Card>
          <Card className="p-4">
            <p className="font-mono-label text-xs uppercase text-[#595959]">Arquivados</p>
            <p className="mt-1 text-2xl font-bold text-[#000000]">
              {pendencies.counts.archivedCount}
            </p>
          </Card>
          <Card className="p-4">
            <p className="font-mono-label text-xs uppercase text-[#595959]">Eventos pendentes</p>
            <p className="mt-1 text-2xl font-bold text-[#000000]">
              {pendencies.counts.pendingEvents}
            </p>
          </Card>
          <Card className="p-4">
            <p className="font-mono-label text-xs uppercase text-[#595959]">Falhas de evento</p>
            <p className="mt-1 text-2xl font-bold text-[#000000]">
              {pendencies.counts.failedEvents}
            </p>
          </Card>
        </section>
      ) : null}

      {pendencies && (pendencies.counts.pendingEvents > 0 || pendencies.counts.failedEvents > 0) ? (
        <Alert tone="warning" title="Eventos editoriais aguardando processamento">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Existem {pendencies.counts.pendingEvents} evento(s) pendente(s) e{' '}
              {pendencies.counts.failedEvents} com falha para atualização de busca e páginas.
            </span>
            <Button
              type="button"
              variant="primary"
              disabled={isProcessingEvents}
              onClick={() => handleProcessEvents(true)}
            >
              {isProcessingEvents ? 'Processando...' : 'Processar eventos pendentes'}
            </Button>
          </div>
        </Alert>
      ) : null}

      {eventResult ? (
        <Alert tone="success" title="Processamento de eventos concluído">
          Verificados: {eventResult.scanned} · Processados: {eventResult.processedEvents} ·
          Execuções efetivas de destino: {eventResult.targetExecutions} · Ignorados (idempotência):{' '}
          {eventResult.skippedAlreadyDelivered}.
        </Alert>
      ) : null}

      {errorMsg ? (
        <Alert tone="error" title="Erro ao consultar painel">
          {errorMsg}
        </Alert>
      ) : null}

      <Card className="p-4">
        <form onSubmit={applyFilters} className="grid gap-3 md:grid-cols-4 lg:grid-cols-7">
          <div>
            <label htmlFor="f-q" className="block text-xs font-bold text-[#000000]">
              Busca
            </label>
            <input
              id="f-q"
              type="text"
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              placeholder="Título ou slug"
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D9D9D9] px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="f-kind" className="block text-xs font-bold text-[#000000]">
              Tipo
            </label>
            <select
              id="f-kind"
              value={filters.kind}
              onChange={(e) => setFilters((f) => ({ ...f, kind: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-2.5 text-sm"
            >
              <option value="">Todos</option>
              {Object.entries(KIND_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-author" className="block text-xs font-bold text-[#000000]">
              Autor
            </label>
            <select
              id="f-author"
              value={filters.authorId}
              onChange={(e) => setFilters((f) => ({ ...f, authorId: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-2.5 text-sm"
            >
              <option value="">Todos</option>
              {references.authors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-status" className="block text-xs font-bold text-[#000000]">
              Status público
            </label>
            <select
              id="f-status"
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-2.5 text-sm"
            >
              <option value="">Todos</option>
              {Object.entries(PUBLIC_STATUS_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-working" className="block text-xs font-bold text-[#000000]">
              Revisão de trabalho
            </label>
            <select
              id="f-working"
              value={filters.workingState}
              onChange={(e) => setFilters((f) => ({ ...f, workingState: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-2.5 text-sm"
            >
              <option value="">Todos</option>
              {Object.entries(REVISION_STATE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-dateFrom" className="block text-xs font-bold text-[#000000]">
              Atualizado desde
            </label>
            <input
              id="f-dateFrom"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D9D9D9] px-2.5 text-sm"
            />
          </div>

          <div className="flex items-end gap-2">
            <Button type="submit" disabled={isLoading} className="flex-1">
              {isLoading ? 'Filtrando...' : 'Filtrar'}
            </Button>
            <Button type="button" variant="outline" onClick={clearFilters}>
              Limpar
            </Button>
          </div>
        </form>
      </Card>

      <div className="overflow-x-auto rounded-xl border border-[#D9D9D9] bg-[#FFFFFF]">
        <table className="w-full min-w-[860px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#D9D9D9] bg-[#F2F2F2] text-xs uppercase text-[#595959]">
              <th className="px-4 py-3 font-mono-label">Conteúdo</th>
              <th className="px-4 py-3 font-mono-label">Versão pública</th>
              <th className="px-4 py-3 font-mono-label">Versão de trabalho</th>
              <th className="px-4 py-3 font-mono-label">Atualizado (UTC)</th>
              <th className="px-4 py-3 font-mono-label text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D9D9D9]">
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#595959]">
                  Nenhum conteúdo encontrado com os filtros aplicados.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-[#F9F9F9]">
                  <td className="px-4 py-3 align-top">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{KIND_LABELS[item.kind] ?? item.kind}</Badge>
                      {item.topic ? <Badge variant="outline">{item.topic}</Badge> : null}
                    </div>
                    <p className="mt-1.5 font-bold text-[#000000]">{item.workingRevision.title}</p>
                    <p className="font-mono-label text-xs text-[#595959]">/{item.slug}</p>
                  </td>

                  <td className="px-4 py-3 align-top">
                    <div className="space-y-1">
                      <span className="inline-block rounded bg-[#F2F2F2] px-2 py-0.5 font-mono-label text-xs font-bold text-[#000000]">
                        {PUBLIC_STATUS_LABELS[item.publicStatus] ?? item.publicStatus}
                      </span>
                      {item.publicRevision ? (
                        <p className="text-xs text-[#242424]">
                          v{item.publicRevision.number} · {item.publicRevision.title}
                        </p>
                      ) : (
                        <p className="text-xs text-[#595959]">Sem versão pública</p>
                      )}
                      {item.archiveReason ? (
                        <p className="text-xs text-[#595959]">Motivo: {item.archiveReason}</p>
                      ) : null}
                    </div>
                  </td>

                  <td className="px-4 py-3 align-top">
                    <div className="space-y-1">
                      <span className="inline-block rounded border border-[#000000] px-2 py-0.5 font-mono-label text-xs font-bold text-[#000000]">
                        v{item.workingRevision.number} ·{' '}
                        {REVISION_STATE_LABELS[item.workingRevision.editorialState] ??
                          item.workingRevision.editorialState}
                      </span>
                      <p className="text-xs text-[#595959]">
                        Autor: {item.workingRevision.authorName ?? '—'}
                      </p>
                      {item.workingRevision.reviewedByName ? (
                        <p className="text-xs text-[#595959]">
                          Revisor: {item.workingRevision.reviewedByName}
                        </p>
                      ) : null}
                    </div>
                  </td>

                  <td className="px-4 py-3 align-top font-mono-label text-xs text-[#595959]">
                    {formatUtcDate(item.updatedAt)}
                  </td>

                  <td className="px-4 py-3 align-top text-right">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      <Link
                        href={`/admin/conteudos/${item.id}`}
                        className="inline-flex min-h-[36px] items-center rounded-full bg-[#000000] px-4 py-1.5 text-xs font-bold text-[#FFFFFF] hover:bg-[#242424]"
                      >
                        Editar
                      </Link>
                      <Link
                        href={`/admin/conteudos/${item.id}/previa`}
                        className="inline-flex min-h-[36px] items-center rounded-full border border-[#000000] px-4 py-1.5 text-xs font-bold text-[#000000] hover:bg-[#F2F2F2]"
                      >
                        Prévia
                      </Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
