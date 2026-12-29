'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createOrbyzePublicClient, type RadarEditorialPitch } from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export interface AdminRadarReviewDashboardProps {
  initialItems: RadarEditorialPitch[];
  initialFilters: {
    status: string;
    aiUsed: string;
    q: string;
  };
}

const PITCH_STATUS_LABELS: Record<string, string> = {
  PENDING_REVIEW: 'Aguardando revisão',
  NEEDS_REPORTING: 'Em apuração',
  APPROVED_FOR_EDITING: 'Aprovada p/ edição',
  REJECTED: 'Rejeitada',
  PUBLISHED: 'Publicada',
  WITHDRAWN: 'Retirada / Arquivada',
};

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

export function AdminRadarReviewDashboard({
  initialItems,
  initialFilters,
}: AdminRadarReviewDashboardProps) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [filters, setFilters] = React.useState(initialFilters);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const client = React.useMemo(() => createOrbyzePublicClient({ baseUrl: '' }), []);

  async function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    const params = new URLSearchParams();
    if (filters.status.trim()) params.set('status', filters.status.trim());
    if (filters.aiUsed.trim()) params.set('aiUsed', filters.aiUsed.trim());
    if (filters.q.trim()) params.set('q', filters.q.trim());

    const qs = params.toString();
    router.replace(qs ? `/admin/radar?${qs}` : '/admin/radar', { scroll: false });

    const res = await client.listAdminRadarPitches(
      {
        status: filters.status || undefined,
        aiUsed: filters.aiUsed === 'true' ? true : filters.aiUsed === 'false' ? false : undefined,
        q: filters.q || undefined,
      },
      { credentials: 'include' },
    );
    setIsLoading(false);
    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }
    setItems(res.data.items);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Revisão Editorial do Radar</h1>
          <p className="text-sm text-muted-foreground">
            Examine origens, direitos, agrupamento, pontuação, evidências e uso de IA antes de
            publicar. Nenhuma pauta se torna pública sem aprovação humana.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/conteudos">
            <Button variant="outline" type="button">
              Voltar ao Painel Editorial
            </Button>
          </Link>
        </div>
      </div>

      {errorMsg ? (
        <Alert tone="error" title="Erro ao carregar pautas">
          {errorMsg}
        </Alert>
      ) : null}

      <Card className="p-4">
        <form onSubmit={applyFilters} className="grid gap-3 md:grid-cols-4">
          <div>
            <label htmlFor="radar-filter-status" className="mb-1 block text-xs font-medium">
              Status editorial
            </label>
            <select
              id="radar-filter-status"
              value={filters.status}
              onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">Todos</option>
              {Object.entries(PITCH_STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="radar-filter-ai" className="mb-1 block text-xs font-medium">
              Uso de IA
            </label>
            <select
              id="radar-filter-ai"
              value={filters.aiUsed}
              onChange={(e) => setFilters((prev) => ({ ...prev, aiUsed: e.target.value }))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">Todos</option>
              <option value="true">Com rascunho/apoio de IA</option>
              <option value="false">Sem IA</option>
            </select>
          </div>

          <div>
            <label htmlFor="radar-filter-q" className="mb-1 block text-xs font-medium">
              Busca por título ou fonte
            </label>
            <input
              id="radar-filter-q"
              type="search"
              value={filters.q}
              onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))}
              placeholder="Ex.: modelo aberto, Finep..."
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end gap-2">
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Filtrando...' : 'Filtrar'}
            </Button>
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <Card className="p-6 text-sm text-muted-foreground">
          Nenhuma pauta encontrada com os filtros atuais.
        </Card>
      ) : (
        <div className="space-y-3" role="list" aria-label="Pautas do Radar">
          {items.map((item) => (
            <Card key={item.id} className="p-4" role="listitem">
              <div className="flex flex-wrap items-start justify-between gap-4">
                {item.collectedItem.imageUrl ? (
                  <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                    <img
                      src={item.collectedItem.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                ) : null}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {PITCH_STATUS_LABELS[item.status] ?? item.status}
                    </Badge>
                    <Badge variant={item.humanReviewed ? 'solid' : 'mist'}>
                      {item.humanReviewed ? 'Revisão humana OK' : 'Sem revisão humana'}
                    </Badge>
                    <Badge variant="outline">{item.aiUsed ? 'IA assistida' : 'Sem IA'}</Badge>
                    {item.triage.totalScore !== null ? (
                      <Badge variant="outline">
                        Pontuação: {item.triage.totalScore.toFixed(1)}
                      </Badge>
                    ) : null}
                    {item.sourceRights.sourceStatus !== 'APPROVED' ||
                    item.sourceRights.allowCollect !== 'ALLOWED' ||
                    item.sourceRights.allowStore !== 'ALLOWED' ? (
                      <Badge variant="inverted">Direitos/Fonte pendentes</Badge>
                    ) : null}
                  </div>
                  <h2 className="text-lg font-semibold">
                    <Link
                      href={`/admin/radar/${encodeURIComponent(item.collectedItemId)}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {item.title}
                    </Link>
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Fonte: <strong>{item.sourceRights.sourceName}</strong> (
                    {item.sourceRights.organization}) · Coletado em{' '}
                    {formatUtcDate(item.collectedItem.firstCollectedAt)}
                    {item.triage.clusterTitle
                      ? ` · Agrupamento: ${item.triage.clusterTitle} (${item.triage.clusterItemCount} itens)`
                      : ''}
                  </p>
                </div>

                <Link href={`/admin/radar/${encodeURIComponent(item.collectedItemId)}`}>
                  <Button variant="outline" size="sm" type="button">
                    Examinar pauta
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
