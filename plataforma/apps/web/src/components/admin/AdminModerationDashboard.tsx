'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  createOrbyzePublicClient,
  type ModerationAction,
  type ModerationActionAudit,
  type ModerationQueueItem,
} from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  buildHubCommentPermalink,
  formatUtcDateTimePtBr,
  MODERATION_ACTION_LABEL_MAP,
  REPORT_REASON_LABEL_MAP,
  REPORT_STATUS_LABEL_MAP,
} from '@/lib/hub-helpers';

export interface AdminModerationDashboardProps {
  readonly initialReports: ModerationQueueItem[];
  readonly initialActions: ModerationActionAudit[];
  readonly initialError: string | null;
}

export function AdminModerationDashboard({
  initialReports,
  initialActions,
  initialError,
}: AdminModerationDashboardProps) {
  const client = React.useMemo(() => createOrbyzePublicClient({ baseUrl: '' }), []);

  const [statusFilter, setStatusFilter] = React.useState<'OPEN' | 'ALL'>('OPEN');
  const [reports, setReports] = React.useState<ModerationQueueItem[]>(initialReports);
  const [actions, setActions] = React.useState<ModerationActionAudit[]>(initialActions);
  const [reasonByReportId, setReasonByReportId] = React.useState<Record<string, string>>({});
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [submittingId, setSubmittingId] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(initialError);
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);

  async function refreshQueue(nextStatus: 'OPEN' | 'ALL' = statusFilter) {
    setIsRefreshing(true);
    setErrorMessage(null);
    const [queueRes, actionsRes] = await Promise.all([
      client.listModerationReports({ status: nextStatus, limit: 40 }, { credentials: 'include' }),
      client.listModerationActions({ limit: 25 }, { credentials: 'include' }),
    ]);
    setIsRefreshing(false);

    if (!queueRes.ok) {
      setErrorMessage(queueRes.errorMessage);
      return;
    }
    setReports(queueRes.data.items);
    if (actionsRes.ok) {
      setActions(actionsRes.data.items);
    }
  }

  async function handleFilterChange(nextStatus: 'OPEN' | 'ALL') {
    setStatusFilter(nextStatus);
    setFeedbackMessage(null);
    await refreshQueue(nextStatus);
  }

  async function handleDecision(item: ModerationQueueItem, action: ModerationAction) {
    const justification = (reasonByReportId[item.id] ?? '').trim();
    if (justification.length < 5) {
      setErrorMessage(
        'Informe uma justificativa com pelo menos 5 caracteres antes de decidir ou restaurar.',
      );
      return;
    }

    setSubmittingId(item.id);
    setErrorMessage(null);
    setFeedbackMessage(null);

    const targetVersion = item.currentCommentVersion ?? item.commentVersion ?? 1;
    const response =
      item.status === 'OPEN'
        ? await client.resolveModerationReport(
            item.id,
            { action, reason: justification, version: targetVersion },
            { credentials: 'include' },
          )
        : await client.moderateCommentDirectly(
            item.commentId,
            { action, reason: justification, version: targetVersion },
            { credentials: 'include' },
          );

    setSubmittingId(null);

    if (!response.ok) {
      setErrorMessage(response.errorMessage);
      return;
    }

    setReasonByReportId((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setFeedbackMessage(
      `Decisão "${MODERATION_ACTION_LABEL_MAP[action]}" registrada (versão ${response.data.commentVersion}, ${response.data.closedReportCount} denúncia(s) encerrada(s)).`,
    );
    await refreshQueue(statusFilter);
  }

  return (
    <div className="space-y-8" data-testid="moderation-dashboard">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D9D9D9] pb-6">
        <div className="space-y-2">
          <p className="font-mono-label text-xs uppercase tracking-widest text-[#595959]">
            ADMINISTRAÇÃO · MODERAÇÃO DO HUB
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#000000]">
            Fila privada de denúncias
          </h1>
          <p className="max-w-[70ch] text-sm leading-relaxed text-[#242424]">
            Analise comentários denunciados com referência da discussão, motivo e histórico da
            última ação. A identidade do denunciante é restrita à moderação e nunca aparece em rotas
            públicas nem na auditoria.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/conteudos">Painel editorial</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/hub">Ver Orbyze Hub</Link>
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar fila">
          <Button
            type="button"
            variant={statusFilter === 'OPEN' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => void handleFilterChange('OPEN')}
          >
            Denúncias em aberto
          </Button>
          <Button
            type="button"
            variant={statusFilter === 'ALL' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => void handleFilterChange('ALL')}
          >
            Histórico completo
          </Button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refreshQueue(statusFilter)}
          disabled={isRefreshing}
        >
          {isRefreshing ? 'Atualizando...' : 'Atualizar fila'}
        </Button>
      </div>

      {feedbackMessage ? (
        <Alert tone="success" title="Decisão registrada" description={feedbackMessage} />
      ) : null}

      {errorMessage ? (
        <Alert
          tone="error"
          title="Não foi possível concluir a moderação"
          description={errorMessage}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refreshQueue(statusFilter)}
            >
              Recarregar fila
            </Button>
          }
        />
      ) : null}

      <section aria-label="Lista de denúncias" className="space-y-4">
        {reports.length === 0 ? (
          <Card surface="mist">
            <CardHeader>
              <CardTitle>Nenhuma denúncia neste filtro</CardTitle>
              <CardDescription>
                {statusFilter === 'OPEN'
                  ? 'Todas as denúncias abertas foram tratadas. Alterne para "Histórico completo" para revisar ou restaurar decisões anteriores.'
                  : 'Ainda não há denúncias registradas no ambiente atual.'}
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          reports.map((item) => {
            const commentStatus = item.commentStatus ?? 'VISIBLE';
            const isHidden = commentStatus !== 'VISIBLE';
            const reasonValue = reasonByReportId[item.id] ?? '';
            const isBusy = submittingId === item.id;
            const currentVer = item.currentCommentVersion ?? item.commentVersion ?? 1;

            return (
              <Card key={item.id} data-testid="moderation-queue-item" className="space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={item.status === 'OPEN' ? 'solid' : 'mist'}>
                      {REPORT_STATUS_LABEL_MAP[item.status] ?? item.status}
                    </Badge>
                    <Badge variant="outline">
                      {REPORT_REASON_LABEL_MAP[item.reason] ?? item.reason}
                    </Badge>
                    <Badge variant="subtle">
                      Comentário {isHidden ? 'OCULTO' : 'VISÍVEL'} · v{currentVer}
                    </Badge>
                    {typeof item.openReportCount === 'number' && item.openReportCount > 1 ? (
                      <Badge variant="solid">{item.openReportCount} denúncias abertas</Badge>
                    ) : null}
                  </div>
                  <span className="font-mono-label text-xs text-[#595959]">
                    Aberta em {formatUtcDateTimePtBr(item.createdAt)} UTC
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#595959]">
                    <span className="font-mono-label uppercase">Artigo:</span>
                    {item.articleSlug ? (
                      <Link
                        href={buildHubCommentPermalink(item.articleSlug, item.commentId)}
                        className="font-medium text-[#000000] underline underline-offset-4"
                      >
                        {item.articleTitle ?? item.articleSlug}
                      </Link>
                    ) : (
                      <span>{item.articleTitle ?? item.commentId}</span>
                    )}
                    <span>·</span>
                    <span className="font-mono-label">Ref: {item.commentId}</span>
                  </div>

                  <div className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4 space-y-1.5">
                    <p className="font-mono-label text-[11px] uppercase tracking-wider text-[#595959]">
                      Texto analisado (visão restrita à moderação) · Autor:{' '}
                      {item.commentAuthorDisplayName ?? 'Conta Orbyze'}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-[#000000]">
                      {item.commentBodyExcerpt ?? '—'}
                    </p>
                  </div>

                  {item.details ? (
                    <p className="text-xs text-[#242424]">
                      <strong>Nota do denunciante:</strong> {item.details}
                    </p>
                  ) : null}

                  <p className="font-mono-label text-[11px] text-[#595959]">
                    Uso restrito à moderação · Denunciado por:{' '}
                    {item.reporterDisplayName ?? item.reporterUserId ?? 'Restrito'} (ID: {item.id})
                  </p>
                </div>

                {item.lastModerationAction ? (
                  <div
                    className="rounded-xl border border-[#000000]/20 bg-[#FFFFFF] p-3 text-xs text-[#242424]"
                    data-testid="last-moderation-reason"
                  >
                    <span className="font-mono-label uppercase text-[#595959]">
                      Última ação ({item.lastModerationAction.action}):
                    </span>{' '}
                    <strong>{item.lastModerationAction.reason}</strong> — por{' '}
                    {item.lastModerationAction.moderatorDisplayName} em{' '}
                    {formatUtcDateTimePtBr(item.lastModerationAction.createdAt)} UTC
                  </div>
                ) : null}

                <div className="space-y-3 border-t border-[#D9D9D9] pt-4">
                  <label
                    htmlFor={`mod-reason-${item.id}`}
                    className="block text-xs font-bold uppercase tracking-wider text-[#000000]"
                  >
                    {isHidden
                      ? 'Nova justificativa obrigatória para restaurar'
                      : 'Justificativa obrigatória da decisão'}
                  </label>
                  <input
                    id={`mod-reason-${item.id}`}
                    type="text"
                    value={reasonValue}
                    onChange={(e) =>
                      setReasonByReportId((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Explique objetivamente o critério aplicado (mín. 5 caracteres)"
                    className="min-h-[44px] w-full rounded-lg border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-sm text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
                  />

                  <div className="flex flex-wrap gap-2">
                    {!isHidden ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleDecision(item, 'keep')}
                        >
                          Manter visível
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleDecision(item, 'hide')}
                        >
                          Ocultar comentário
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleDecision(item, 'restore')}
                      >
                        Restaurar comentário
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </section>

      <section aria-label="Histórico de auditoria de moderação" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-[#000000]">
            Registro de auditoria (sem corpo nem denunciante)
          </h2>
          <p className="text-sm text-[#595959]">
            Cada decisão grava quem decidiu, ação, motivo e versões de estado sem replicar o texto
            do comentário.
          </p>
        </div>

        <Card>
          <CardContent className="pt-6">
            {actions.length === 0 ? (
              <p className="text-sm text-[#595959]">Nenhuma decisão registrada ainda.</p>
            ) : (
              <ul className="divide-y divide-[#D9D9D9]">
                {actions.map((act) => (
                  <li key={act.id} className="py-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#000000]">
                        {MODERATION_ACTION_LABEL_MAP[act.action]} · {act.moderatorDisplayName}
                      </span>
                      <span className="font-mono-label text-xs text-[#595959]">
                        {formatUtcDateTimePtBr(act.createdAt)} UTC · v{act.targetVersion} → v
                        {act.newVersion} ({act.previousStatus} → {act.newStatus})
                      </span>
                    </div>
                    <p className="mt-1 text-[#242424]">Motivo: {act.reason}</p>
                    <p className="font-mono-label text-[11px] text-[#595959]">
                      Comentário: {act.commentId}
                      {act.reportId ? ` · Denúncia: ${act.reportId}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
