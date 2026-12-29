'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  createOrbyzePublicClient,
  type RadarPitchDetailResponse,
  type RadarPitchEvidence,
} from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export interface AdminRadarPitchDetailProps {
  initialDetail: RadarPitchDetailResponse;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING_REVIEW: 'Aguardando revisão',
  NEEDS_REPORTING: 'Em apuração',
  APPROVED_FOR_EDITING: 'Aprovada para edição',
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

export function AdminRadarPitchDetail({ initialDetail }: AdminRadarPitchDetailProps) {
  const [detail, setDetail] = React.useState(initialDetail);
  const { pitch, eligibility, auditEvents } = detail;

  const [title, setTitle] = React.useState(pitch.title);
  const [slug, setSlug] = React.useState(pitch.slug);
  const [summary, setSummary] = React.useState(pitch.summary ?? '');
  const [topicSlug, setTopicSlug] = React.useState(pitch.topicSlug ?? '');
  const [bodyMarkdown, setBodyMarkdown] = React.useState(pitch.bodyMarkdown);
  const [editorialNotes, setEditorialNotes] = React.useState(pitch.editorialNotes ?? '');
  const [evidences, setEvidences] = React.useState<RadarPitchEvidence[]>(pitch.evidences);
  const [newEvidenceLabel, setNewEvidenceLabel] = React.useState('');
  const [newEvidenceUrl, setNewEvidenceUrl] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [humanApproved, setHumanApproved] = React.useState(false);

  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const client = React.useMemo(() => createOrbyzePublicClient({ baseUrl: '' }), []);

  function syncFromDetail(next: RadarPitchDetailResponse) {
    setDetail(next);
    setTitle(next.pitch.title);
    setSlug(next.pitch.slug);
    setSummary(next.pitch.summary ?? '');
    setTopicSlug(next.pitch.topicSlug ?? '');
    setBodyMarkdown(next.pitch.bodyMarkdown);
    setEditorialNotes(next.pitch.editorialNotes ?? '');
    setEvidences(next.pitch.evidences);
  }

  function addEvidence() {
    const url = newEvidenceUrl.trim();
    if (!url) return;
    setEvidences((prev) => [
      ...prev,
      {
        label: newEvidenceLabel.trim() || url,
        url,
        accessedAt: new Date().toISOString(),
      },
    ]);
    setNewEvidenceLabel('');
    setNewEvidenceUrl('');
  }

  function removeEvidence(index: number) {
    setEvidences((prev) => prev.filter((_, idx) => idx !== index));
  }

  function buildDraftPayload() {
    return {
      expectedVersion: pitch.version,
      title,
      slug,
      summary: summary.trim() || null,
      topicSlug: topicSlug.trim() || null,
      bodyMarkdown,
      evidences,
      editorialNotes: editorialNotes.trim() || null,
      reason: reason.trim() || null,
    };
  }

  async function runAction(
    actionKey: string,
    fn: () => ReturnType<typeof client.saveAdminRadarPitchDraft>,
    okMessage: string,
  ) {
    setBusyAction(actionKey);
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await fn();
    setBusyAction(null);
    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }
    syncFromDetail(res.data);
    setReason('');
    setSuccessMsg(okMessage);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{STATUS_LABELS[pitch.status] ?? pitch.status}</Badge>
            <Badge variant={pitch.humanReviewed ? 'solid' : 'mist'}>
              {pitch.humanReviewed
                ? `Revisado por humano (${formatUtcDate(pitch.reviewedAt)})`
                : 'Aguardando revisão humana'}
            </Badge>
            <Badge variant="outline">
              {pitch.aiUsed
                ? `IA utilizada (${pitch.aiModelVersion ?? 'modelo não informado'} / ${pitch.aiPromptVersion ?? 'prompt s/ versão'})`
                : 'Sem conteúdo gerado por IA'}
            </Badge>
            <Badge variant="outline">Versão {pitch.version}</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">{pitch.title}</h1>
          <p className="text-xs text-muted-foreground">
            Item coletado: <code>{pitch.collectedItemId}</code> · URL original:{' '}
            <a
              href={pitch.collectedItem.canonicalUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="underline"
            >
              {pitch.collectedItem.canonicalUrl}
            </a>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/admin/radar">
            <Button variant="outline" type="button">
              Voltar às pautas
            </Button>
          </Link>
          {pitch.contentId && pitch.contentStatus === 'PUBLISHED' && pitch.contentSlug ? (
            <Link href={`/radar/${encodeURIComponent(pitch.contentSlug)}`}>
              <Button variant="outline" type="button">
                Ver notícia publicada
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      {errorMsg ? (
        <Alert tone="error" title="Ação não concluída">
          {errorMsg}
        </Alert>
      ) : null}
      {successMsg ? (
        <Alert tone="success" title="Atualização registrada">
          {successMsg}
        </Alert>
      ) : null}

      {!eligibility.eligible ? (
        <Alert tone="warning" title="Bloqueios para aprovação/publicação">
          <ul className="mt-1 list-disc pl-5 text-sm">
            {eligibility.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-4 text-lg font-semibold">Edição e Rascunho Editorial</h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="pitch-title" className="mb-1 block text-sm font-medium">
                  Título
                </label>
                <input
                  id="pitch-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="pitch-slug" className="mb-1 block text-sm font-medium">
                    Slug público
                  </label>
                  <input
                    id="pitch-slug"
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pitch-topic" className="mb-1 block text-sm font-medium">
                    Tema (topicSlug)
                  </label>
                  <input
                    id="pitch-topic"
                    type="text"
                    value={topicSlug}
                    onChange={(e) => setTopicSlug(e.target.value)}
                    placeholder="Ex.: modelos, agentes, pesquisa"
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pitch-summary" className="mb-1 block text-sm font-medium">
                  Síntese editorial
                </label>
                <textarea
                  id="pitch-summary"
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="pitch-body" className="mb-1 block text-sm font-medium">
                  Texto completo (Markdown: contexto, o que mudou, relevância e limitações)
                </label>
                <textarea
                  id="pitch-body"
                  rows={10}
                  value={bodyMarkdown}
                  onChange={(e) => setBodyMarkdown(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium">Evidências e fontes verificadas</span>
                {evidences.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhuma evidência registrada.</p>
                ) : (
                  <ul className="space-y-2">
                    {evidences.map((ev, index) => (
                      <li
                        key={`${ev.url}-${index}`}
                        className="flex items-center justify-between gap-2 rounded border border-border p-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium">{ev.label}</div>
                          <div className="truncate text-muted-foreground">{ev.url}</div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => removeEvidence(index)}
                        >
                          Remover
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="grid gap-2 pt-2 md:grid-cols-5">
                  <input
                    type="text"
                    aria-label="Rótulo da evidência"
                    placeholder="Rótulo da fonte"
                    value={newEvidenceLabel}
                    onChange={(e) => setNewEvidenceLabel(e.target.value)}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm md:col-span-2"
                  />
                  <input
                    type="url"
                    aria-label="URL da evidência"
                    placeholder="https://..."
                    value={newEvidenceUrl}
                    onChange={(e) => setNewEvidenceUrl(e.target.value)}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm md:col-span-2"
                  />
                  <Button type="button" variant="outline" onClick={addEvidence}>
                    Adicionar
                  </Button>
                </div>
              </div>

              <div>
                <label htmlFor="pitch-notes" className="mb-1 block text-sm font-medium">
                  Notas internas de revisão
                </label>
                <textarea
                  id="pitch-notes"
                  rows={2}
                  value={editorialNotes}
                  onChange={(e) => setEditorialNotes(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="pitch-reason" className="mb-1 block text-sm font-medium">
                  Justificativa / Motivo (obrigatório para pedir apuração, rejeitar, corrigir ou
                  retirar)
                </label>
                <input
                  id="pitch-reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Descreva a justificativa editorial..."
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={humanApproved}
                  onChange={(e) => setHumanApproved(e.target.checked)}
                />
                <span>
                  Confirmo revisão humana, verificação de fontes e direitos antes de publicar
                </span>
              </label>

              <div className="flex flex-wrap gap-2 pt-2">
                {pitch.status !== 'PUBLISHED' && pitch.status !== 'WITHDRAWN' ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runAction(
                          'save',
                          () =>
                            client.saveAdminRadarPitchDraft(pitch.id, buildDraftPayload(), {
                              credentials: 'include',
                            }),
                          'Rascunho salvo com sucesso.',
                        )
                      }
                    >
                      {busyAction === 'save' ? 'Salvando...' : 'Salvar rascunho'}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runAction(
                          'reporting',
                          () =>
                            client.requestAdminRadarPitchReporting(
                              pitch.id,
                              { expectedVersion: pitch.version, reason },
                              { credentials: 'include' },
                            ),
                          'Pauta marcada para apuração adicional.',
                        )
                      }
                    >
                      Pedir apuração
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runAction(
                          'reject',
                          () =>
                            client.rejectAdminRadarPitch(
                              pitch.id,
                              { expectedVersion: pitch.version, reason },
                              { credentials: 'include' },
                            ),
                          'Pauta rejeitada com justificativa registrada.',
                        )
                      }
                    >
                      Rejeitar
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runAction(
                          'approve',
                          () =>
                            client.approveAdminRadarPitch(pitch.id, buildDraftPayload(), {
                              credentials: 'include',
                            }),
                          'Pauta aprovada para edição e vinculada ao sistema editorial.',
                        )
                      }
                    >
                      Aprovar para edição
                    </Button>

                    <Button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runAction(
                          'publish',
                          () =>
                            client.publishAdminRadarPitch(
                              pitch.id,
                              { ...buildDraftPayload(), humanApproved },
                              { credentials: 'include' },
                            ),
                          'Notícia publicada e cache revalidado.',
                        )
                      }
                    >
                      {busyAction === 'publish' ? 'Publicando...' : 'Publicar notícia'}
                    </Button>
                  </>
                ) : null}

                {pitch.status === 'PUBLISHED' ? (
                  <Button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      runAction(
                        'correct',
                        () =>
                          client.correctAdminRadarPitch(
                            pitch.id,
                            { ...buildDraftPayload(), reason },
                            { credentials: 'include' },
                          ),
                        'Correção publicada com nova revisão editorial.',
                      )
                    }
                  >
                    Publicar correção
                  </Button>
                ) : null}

                {pitch.status !== 'WITHDRAWN' && pitch.status !== 'REJECTED' ? (
                  <Button
                    type="button"
                    variant="inverted"
                    disabled={busyAction !== null}
                    onClick={() =>
                      runAction(
                        'withdraw',
                        () =>
                          client.withdrawAdminRadarPitch(
                            pitch.id,
                            { expectedVersion: pitch.version, reason },
                            { credentials: 'include' },
                          ),
                        'Conteúdo retirado/arquivado com remoção imediata das rotas públicas.',
                      )
                    }
                  >
                    Retirar / Arquivar
                  </Button>
                ) : null}
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-lg font-semibold">Histórico de Auditoria Editorial</h2>
            {auditEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum evento registrado ainda.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {auditEvents.map((ev) => (
                  <li key={ev.id} className="rounded border border-border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{ev.action}</strong>
                      <span className="text-xs text-muted-foreground">
                        {formatUtcDate(ev.createdAt)} ·{' '}
                        {ev.actorName ?? ev.actorUserId ?? 'Sistema'}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {ev.fromStatus ?? '—'} → {ev.toStatus}
                      {ev.reason ? ` · Motivo: ${ev.reason}` : ''}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-3 text-base font-semibold">Origem e Direitos da Fonte</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Fonte</dt>
                <dd className="font-medium">{pitch.sourceRights.sourceName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Organização</dt>
                <dd>{pitch.sourceRights.organization}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Status da fonte</dt>
                <dd>{pitch.sourceRights.sourceStatus}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Coleta (allowCollect)</dt>
                <dd>{pitch.sourceRights.allowCollect}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Armazenar (allowStore)</dt>
                <dd>{pitch.sourceRights.allowStore}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Enviar p/ IA</dt>
                <dd>{pitch.sourceRights.allowSendToAi}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Resumir</dt>
                <dd>{pitch.sourceRights.allowSummarize}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Traduzir</dt>
                <dd>{pitch.sourceRights.allowTranslate}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Exibir trechos</dt>
                <dd>{pitch.sourceRights.allowExcerptDisplay}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Uso de imagens</dt>
                <dd>{pitch.sourceRights.allowImageUse}</dd>
              </div>
              {pitch.collectedItem.imageUrl ? (
                <div className="pt-2">
                  <dt className="mb-1 text-muted-foreground">Imagem coletada da notícia</dt>
                  <dd>
                    <div className="overflow-hidden rounded-md border border-border bg-muted">
                      <img
                        src={pitch.collectedItem.imageUrl}
                        alt={pitch.title}
                        className="max-h-48 w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Ref. verificação</dt>
                <dd>{pitch.sourceRights.rightsVerificationRef ?? '—'}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-base font-semibold">Triagem, Agrupamento e Pontuação</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Agrupamento</dt>
                <dd className="text-right font-medium">
                  {pitch.triage.clusterTitle ?? 'Sem agrupamento'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Itens / Fontes</dt>
                <dd>
                  {pitch.triage.clusterItemCount} itens / {pitch.triage.clusterDistinctSourceCount}{' '}
                  fontes
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Pontuação total</dt>
                <dd className="font-semibold">
                  {pitch.triage.totalScore !== null ? pitch.triage.totalScore.toFixed(1) : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Suficiência dos dados</dt>
                <dd>{pitch.triage.metadataSufficiency ?? 'Não avaliada'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Status IA</dt>
                <dd>{pitch.triage.aiStatus ?? 'NOT_REQUESTED'}</dd>
              </div>
            </dl>
            {pitch.triage.scoreRationale ? (
              <p className="mt-3 text-xs text-muted-foreground">{pitch.triage.scoreRationale}</p>
            ) : null}
            {pitch.triage.aiLimitationReason ? (
              <p className="mt-2 text-xs font-medium text-destructive">
                Limitação registrada: {pitch.triage.aiLimitationReason}
              </p>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
