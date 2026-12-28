'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  createOrbyzePublicClient,
  type CurrentUserProfile,
  type PublicComment,
  type PublicCommentThread,
  type ReportReason,
} from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  formatUtcDateTimePtBr,
  generateCommentIdempotencyKey,
  HUB_COMMENT_MAX_LENGTH,
  HUB_COMMENT_MIN_LENGTH,
  HUB_GUIDELINES,
  REPORT_REASON_OPTIONS,
} from '@/lib/hub-helpers';

export interface RadarCommentsSectionProps {
  readonly articleId: string;
  readonly articleSlug: string;
  readonly currentProfile: CurrentUserProfile | null;
  readonly initialThreads: PublicCommentThread[];
  readonly initialVisibleCount: number;
  readonly initialNextCursor: string | null;
  readonly highlightedCommentId?: string | null;
  readonly initialError?: string | null;
}

export function RadarCommentsSection({
  articleId,
  articleSlug,
  currentProfile,
  initialThreads,
  initialVisibleCount,
  initialNextCursor,
  highlightedCommentId = null,
  initialError = null,
}: RadarCommentsSectionProps) {
  const client = React.useMemo(() => createOrbyzePublicClient({ baseUrl: '' }), []);
  const draftStorageKey = `orbyze:hub-draft:${articleId}`;

  const [threads, setThreads] = React.useState<PublicCommentThread[]>(initialThreads);
  const [visibleCount, setVisibleCount] = React.useState<number>(initialVisibleCount);
  const [nextCursor, setNextCursor] = React.useState<string | null>(initialNextCursor);

  React.useEffect(() => {
    setThreads(initialThreads);
    setVisibleCount(initialVisibleCount);
    setNextCursor(initialNextCursor);
  }, [initialThreads, initialVisibleCount, initialNextCursor]);
  const [extraRepliesByRoot, setExtraRepliesByRoot] = React.useState<
    Record<string, { items: PublicComment[]; nextCursor: string | null }>
  >({});

  // Novo comentário raiz
  const [rootBody, setRootBody] = React.useState('');
  const [rootIdemKey, setRootIdemKey] = React.useState<string>(() =>
    generateCommentIdempotencyKey(),
  );
  const [isPostingRoot, setIsPostingRoot] = React.useState(false);

  // Responder a uma raiz (1 nível)
  const [replyTargetId, setReplyTargetId] = React.useState<string | null>(null);
  const [replyBody, setReplyBody] = React.useState('');
  const [replyIdemKey, setReplyIdemKey] = React.useState<string>(() =>
    generateCommentIdempotencyKey(),
  );
  const [isPostingReply, setIsPostingReply] = React.useState(false);

  // Edição inline (próprio autor)
  const [editingCommentId, setEditingCommentId] = React.useState<string | null>(null);
  const [editingBody, setEditingBody] = React.useState('');
  const [isSavingEdit, setIsSavingEdit] = React.useState(false);

  // Denúncia inline
  const [reportingCommentId, setReportingCommentId] = React.useState<string | null>(null);
  const [reportReason, setReportReason] = React.useState<ReportReason>('spam');
  const [reportDetails, setReportDetails] = React.useState('');
  const [isSubmittingReport, setIsSubmittingReport] = React.useState(false);
  const [reportedIds, setReportedIds] = React.useState<Record<string, boolean>>({});

  // Estados de recuperação, limite de frequência (429) e paginação
  const [isLoadingMoreRoots, setIsLoadingMoreRoots] = React.useState(false);
  const [loadingRepliesRootId, setLoadingRepliesRootId] = React.useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = React.useState<number>(0);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(initialError);
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);

  const canParticipate = Boolean(currentProfile && currentProfile.emailVerified);
  const loginReturnUrl = `/entrar?returnTo=${encodeURIComponent(`/radar/${articleSlug}#hub-discussao`)}`;

  // Restaura rascunho local ao retornar do login
  React.useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(draftStorageKey);
      if (saved) {
        setRootBody(saved);
      }
    } catch {
      // sessionStorage opcional
    }
  }, [draftStorageKey]);

  React.useEffect(() => {
    try {
      if (rootBody.trim().length > 0) {
        window.sessionStorage.setItem(draftStorageKey, rootBody);
      } else {
        window.sessionStorage.removeItem(draftStorageKey);
      }
    } catch {
      // Ignora erro de storage
    }
  }, [draftStorageKey, rootBody]);

  // Contador regressivo para erro 429
  React.useEffect(() => {
    if (cooldownSeconds <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  async function reloadFirstPage() {
    setErrorMsg(null);
    const res = await client.listArticleComments(articleSlug, { limit: 20 });
    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }
    setThreads(res.data.threads);
    setVisibleCount(res.data.visibleCount);
    setNextCursor(res.data.nextCursor);
    setExtraRepliesByRoot({});
  }

  async function handlePublishRoot(event: React.FormEvent) {
    event.preventDefault();
    if (!canParticipate || cooldownSeconds > 0) {
      return;
    }
    const trimmed = rootBody.trim();
    if (trimmed.length < HUB_COMMENT_MIN_LENGTH || trimmed.length > HUB_COMMENT_MAX_LENGTH) {
      setErrorMsg(
        `O comentário deve ter entre ${HUB_COMMENT_MIN_LENGTH} e ${HUB_COMMENT_MAX_LENGTH} caracteres.`,
      );
      return;
    }

    setIsPostingRoot(true);
    setErrorMsg(null);
    setStatusMsg(null);

    const res = await client.createArticleComment(
      articleId,
      { body: rootBody },
      { idempotencyKey: rootIdemKey, callOptions: { credentials: 'include' } },
    );
    setIsPostingRoot(false);

    if (!res.ok) {
      if (res.httpStatus === 429) {
        setCooldownSeconds(res.error?.retryAfterSeconds ?? 60);
      }
      setErrorMsg(res.errorMessage);
      return;
    }

    setRootBody('');
    setRootIdemKey(generateCommentIdempotencyKey());
    setStatusMsg('Comentário publicado na conversa do Radar.');
    await reloadFirstPage();
  }

  async function handlePublishReply(event: React.FormEvent, parentId: string) {
    event.preventDefault();
    if (!canParticipate || cooldownSeconds > 0) {
      return;
    }
    const trimmed = replyBody.trim();
    if (trimmed.length < HUB_COMMENT_MIN_LENGTH || trimmed.length > HUB_COMMENT_MAX_LENGTH) {
      setErrorMsg(
        `A resposta deve ter entre ${HUB_COMMENT_MIN_LENGTH} e ${HUB_COMMENT_MAX_LENGTH} caracteres.`,
      );
      return;
    }

    setIsPostingReply(true);
    setErrorMsg(null);
    setStatusMsg(null);

    const res = await client.createArticleComment(
      articleId,
      { parentId, body: replyBody },
      { idempotencyKey: replyIdemKey, callOptions: { credentials: 'include' } },
    );
    setIsPostingReply(false);

    if (!res.ok) {
      if (res.httpStatus === 429) {
        setCooldownSeconds(res.error?.retryAfterSeconds ?? 60);
      }
      setErrorMsg(res.errorMessage);
      return;
    }

    setReplyBody('');
    setReplyTargetId(null);
    setReplyIdemKey(generateCommentIdempotencyKey());
    setStatusMsg('Resposta publicada.');
    await reloadFirstPage();
  }

  async function handleSaveEdit(event: React.FormEvent, commentId: string) {
    event.preventDefault();
    const trimmed = editingBody.trim();
    if (trimmed.length < HUB_COMMENT_MIN_LENGTH || trimmed.length > HUB_COMMENT_MAX_LENGTH) {
      setErrorMsg(
        `O texto editado deve ter entre ${HUB_COMMENT_MIN_LENGTH} e ${HUB_COMMENT_MAX_LENGTH} caracteres.`,
      );
      return;
    }

    setIsSavingEdit(true);
    setErrorMsg(null);
    setStatusMsg(null);

    const res = await client.editOwnComment(
      commentId,
      { body: editingBody },
      { credentials: 'include' },
    );
    setIsSavingEdit(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }

    setEditingCommentId(null);
    setEditingBody('');
    setStatusMsg('Comentário atualizado.');
    await reloadFirstPage();
  }

  async function handleReportSubmit(event: React.FormEvent, commentId: string) {
    event.preventDefault();
    setIsSubmittingReport(true);
    setErrorMsg(null);
    setStatusMsg(null);

    const res = await client.reportComment(
      commentId,
      {
        reason: reportReason,
        details: reportDetails.trim() || null,
      },
      { credentials: 'include' },
    );
    setIsSubmittingReport(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }

    setReportedIds((prev) => ({ ...prev, [commentId]: true }));
    setReportingCommentId(null);
    setReportDetails('');
    setStatusMsg('Denúncia registrada para revisão privada da moderação.');
  }

  async function handleLoadMoreReplies(thread: PublicCommentThread) {
    const existingExtra = extraRepliesByRoot[thread.id];
    const cursor = existingExtra ? existingExtra.nextCursor : thread.nextRepliesCursor;
    if (!cursor) {
      return;
    }

    setLoadingRepliesRootId(thread.id);
    setErrorMsg(null);
    const res = await client.listCommentReplies(thread.id, { limit: 20, cursor });
    setLoadingRepliesRootId(null);

    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }

    setExtraRepliesByRoot((prev) => {
      const current = prev[thread.id]?.items ?? [];
      const seen = new Set(current.map((item) => item.id));
      const merged = [...current];
      for (const item of res.data.items) {
        if (!seen.has(item.id)) {
          merged.push(item);
        }
      }
      return {
        ...prev,
        [thread.id]: {
          items: merged,
          nextCursor: res.data.nextCursor,
        },
      };
    });
  }

  async function handleLoadMoreRoots() {
    if (!nextCursor) {
      return;
    }
    setIsLoadingMoreRoots(true);
    setErrorMsg(null);
    const res = await client.listArticleComments(articleSlug, { limit: 20, cursor: nextCursor });
    setIsLoadingMoreRoots(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }

    setThreads((prev) => {
      const seen = new Set(prev.map((t) => t.id));
      const appended = res.data.threads.filter((t) => !seen.has(t.id));
      return [...prev, ...appended];
    });
    setVisibleCount(res.data.visibleCount);
    setNextCursor(res.data.nextCursor);
  }

  return (
    <div className="space-y-6" data-testid="radar-hub-discussion">
      {/* Regras de convivência */}
      <details className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4">
        <summary className="cursor-pointer font-mono-label text-xs font-medium uppercase tracking-wider text-[#000000]">
          Regras de convivência e limites do Orbyze Hub
        </summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[#242424]">
          {HUB_GUIDELINES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </details>

      {/* Cabeçalho com total de comentários visíveis */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
          <span data-testid="hub-visible-count">{visibleCount}</span>{' '}
          {visibleCount === 1 ? 'comentário visível' : 'comentários visíveis'}
        </p>
        <Link
          href="/hub"
          className="text-xs font-medium text-[#000000] underline underline-offset-4"
        >
          Ver todas as conversas no Hub
        </Link>
      </div>

      {/* Formulário ou convite para entrar */}
      {!currentProfile ? (
        <Card surface="mist" className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#000000]">
                Participe da conversa sobre este artigo
              </p>
              <p className="text-xs text-[#595959]">
                Leitura aberta a todos. Para publicar, responder ou denunciar, entre com sua conta
                (seu apelido público será exibido; e-mail e dados internos permanecem privados).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="primary" size="sm">
                <Link href={loginReturnUrl}>Entre para comentar</Link>
              </Button>
            </div>
          </div>
        </Card>
      ) : !currentProfile.emailVerified ? (
        <Alert
          tone="warning"
          title="Confirme seu e-mail para comentar"
          description={`Você entrou como ${currentProfile.displayName}, mas precisa confirmar seu e-mail antes de publicar ou denunciar.`}
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/conta">Confirmar em Minha conta</Link>
            </Button>
          }
        />
      ) : (
        <form onSubmit={(e) => void handlePublishRoot(e)} className="space-y-3">
          <label htmlFor="hub-new-comment" className="block text-sm font-bold text-[#000000]">
            Comentar como {currentProfile.displayName}
          </label>
          <textarea
            id="hub-new-comment"
            rows={3}
            maxLength={HUB_COMMENT_MAX_LENGTH}
            value={rootBody}
            onChange={(e) => {
              setRootBody(e.target.value);
              setRootIdemKey(generateCommentIdempotencyKey());
            }}
            placeholder="Compartilhe uma dúvida, trecho analisado ou teste prático sobre este artigo..."
            className="w-full rounded-xl border border-[#000000] bg-[#FFFFFF] p-3 text-sm text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono-label text-xs text-[#595959]">
              {rootBody.trim().length}/{HUB_COMMENT_MAX_LENGTH} caracteres (texto simples)
            </span>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isPostingRoot || cooldownSeconds > 0}
            >
              {cooldownSeconds > 0
                ? `Aguarde ${cooldownSeconds}s para tentar novamente`
                : isPostingRoot
                  ? 'Publicando...'
                  : 'Publicar comentário'}
            </Button>
          </div>
        </form>
      )}

      {cooldownSeconds > 0 ? (
        <Alert
          tone="warning"
          title="Limite de publicações atingido"
          description={`O Hub permite até 5 publicações por minuto por conta. Aguarde ${cooldownSeconds}s para repetir o envio sem perder seu texto.`}
        />
      ) : null}

      {statusMsg ? (
        <Alert tone="success" title="Atualização do Hub" description={statusMsg} />
      ) : null}

      {errorMsg ? (
        <Alert
          tone="error"
          title="Não foi possível concluir a ação no Hub"
          description={errorMsg}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void reloadFirstPage()}
            >
              Tentar novamente
            </Button>
          }
        />
      ) : null}

      {/* Lista de conversas raiz + respostas de 1 nível */}
      {threads.length === 0 ? (
        <p className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-5 text-sm text-[#595959]">
          Ainda não há comentários nesta discussão. Seja a primeira pessoa a iniciar uma troca
          objetiva.
        </p>
      ) : (
        <div className="space-y-5" data-testid="hub-threads-list">
          {threads.map((thread) => {
            const extraState = extraRepliesByRoot[thread.id];
            const loadedExtras = extraState?.items ?? [];
            const allReplies = [...thread.repliesPreview, ...loadedExtras];
            const remainingRepliesCursor = extraState
              ? extraState.nextCursor
              : thread.nextRepliesCursor;
            const remainingCount = Math.max(0, thread.replyCount - allReplies.length);
            const isHighlighted = highlightedCommentId === thread.id;
            const isRootHidden = thread.status !== 'VISIBLE';
            const isAuthor = Boolean(
              currentProfile && thread.author && currentProfile.id === thread.author.id,
            );

            return (
              <article
                key={thread.id}
                id={thread.id}
                data-testid="hub-comment-thread"
                className={`rounded-2xl border p-5 space-y-4 ${
                  isHighlighted
                    ? 'border-2 border-[#000000] bg-[#F2F2F2]'
                    : 'border-[#D9D9D9] bg-[#FFFFFF]'
                }`}
              >
                {isRootHidden ? (
                  <div
                    className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4"
                    data-testid="hidden-comment-marker"
                  >
                    <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
                      Comentário removido pela moderação.
                    </p>
                    <p className="mt-1 text-xs text-[#595959]">
                      Referência #{thread.id.slice(-8)} · Respostas válidas abaixo foram
                      preservadas.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#000000]">
                          {thread.author?.displayName ?? 'Participante'}
                        </span>
                        {thread.editedAt ? <Badge variant="subtle">editado</Badge> : null}
                      </div>
                      <a
                        href={`#${thread.id}`}
                        className="font-mono-label text-xs text-[#595959] underline-offset-4 hover:underline"
                      >
                        {formatUtcDateTimePtBr(thread.createdAt)} UTC
                      </a>
                    </div>

                    {editingCommentId === thread.id ? (
                      <form
                        onSubmit={(e) => void handleSaveEdit(e, thread.id)}
                        className="space-y-2 pt-1"
                      >
                        <textarea
                          rows={3}
                          maxLength={HUB_COMMENT_MAX_LENGTH}
                          value={editingBody}
                          onChange={(e) => setEditingBody(e.target.value)}
                          className="w-full rounded-lg border border-[#000000] bg-[#FFFFFF] p-2.5 text-sm text-[#000000]"
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button type="submit" variant="primary" size="sm" disabled={isSavingEdit}>
                            {isSavingEdit ? 'Salvando...' : 'Salvar edição'}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingCommentId(null)}
                          >
                            Cancelar
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#242424]">
                        {thread.body}
                      </p>
                    )}

                    {/* Ações na raiz visível */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {canParticipate ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTargetId((prev) => (prev === thread.id ? null : thread.id));
                            setReplyBody('');
                            setReplyIdemKey(generateCommentIdempotencyKey());
                          }}
                          className="min-h-[36px] text-xs font-bold text-[#000000] underline underline-offset-4"
                        >
                          Responder
                        </button>
                      ) : (
                        <Link
                          href={`/entrar?returnTo=${encodeURIComponent(`/radar/${articleSlug}#${thread.id}`)}`}
                          className="text-xs font-medium text-[#595959] underline underline-offset-4 hover:text-[#000000]"
                        >
                          Entrar para responder
                        </Link>
                      )}

                      {isAuthor && canParticipate ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCommentId(thread.id);
                            setEditingBody(thread.body ?? '');
                          }}
                          className="min-h-[36px] text-xs font-medium text-[#595959] underline underline-offset-4 hover:text-[#000000]"
                        >
                          Editar
                        </button>
                      ) : null}

                      {canParticipate ? (
                        reportedIds[thread.id] ? (
                          <span className="font-mono-label text-xs text-[#595959]">
                            Denúncia registrada
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setReportingCommentId((prev) =>
                                prev === thread.id ? null : thread.id,
                              );
                              setReportReason('spam');
                              setReportDetails('');
                            }}
                            className="min-h-[36px] text-xs font-medium text-[#595959] underline underline-offset-4 hover:text-[#000000]"
                          >
                            Denunciar
                          </button>
                        )
                      ) : null}
                    </div>
                  </div>
                )}

                {/* Caixa de denúncia na raiz */}
                {reportingCommentId === thread.id ? (
                  <form
                    onSubmit={(e) => void handleReportSubmit(e, thread.id)}
                    className="rounded-xl border border-[#000000] bg-[#F2F2F2] p-4 space-y-3"
                  >
                    <p className="text-xs font-bold text-[#000000]">
                      Denunciar comentário à moderação
                    </p>
                    <select
                      aria-label="Motivo da denúncia"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value as ReportReason)}
                      className="min-h-[44px] w-full rounded-lg border border-[#000000] bg-[#FFFFFF] px-3 text-sm text-[#000000]"
                    >
                      {REPORT_REASON_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Detalhamento opcional para a equipe (privado)"
                      className="min-h-[44px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-3 text-sm text-[#000000]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={isSubmittingReport}
                      >
                        {isSubmittingReport ? 'Enviando...' : 'Confirmar denúncia'}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setReportingCommentId(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </form>
                ) : null}

                {/* Formulário de resposta direta (apenas se raiz VISÍVEL) */}
                {!isRootHidden && replyTargetId === thread.id ? (
                  <form
                    onSubmit={(e) => void handlePublishReply(e, thread.id)}
                    className="ml-4 border-l-2 border-[#000000] pl-4 space-y-2"
                  >
                    <label
                      htmlFor={`reply-input-${thread.id}`}
                      className="block text-xs font-bold text-[#000000]"
                    >
                      Responder a {thread.author?.displayName ?? 'este comentário'}
                    </label>
                    <textarea
                      id={`reply-input-${thread.id}`}
                      rows={2}
                      maxLength={HUB_COMMENT_MAX_LENGTH}
                      value={replyBody}
                      onChange={(e) => {
                        setReplyBody(e.target.value);
                        setReplyIdemKey(generateCommentIdempotencyKey());
                      }}
                      className="w-full rounded-lg border border-[#000000] bg-[#FFFFFF] p-2.5 text-sm text-[#000000]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={isPostingReply || cooldownSeconds > 0}
                      >
                        {isPostingReply ? 'Enviando...' : 'Publicar resposta'}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setReplyTargetId(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </form>
                ) : null}

                {/* Respostas de 1 nível (máximo 3 na prévia inicial) */}
                {allReplies.length > 0 ? (
                  <div className="ml-4 space-y-3 border-l-2 border-[#D9D9D9] pl-4">
                    {allReplies.map((reply) => {
                      const isReplyHighlighted = highlightedCommentId === reply.id;
                      const isReplyAuthor = Boolean(
                        currentProfile && reply.author && currentProfile.id === reply.author.id,
                      );

                      return (
                        <div
                          key={reply.id}
                          id={reply.id}
                          data-testid="hub-comment-reply"
                          className={`rounded-xl border p-3.5 space-y-2 ${
                            isReplyHighlighted
                              ? 'border-2 border-[#000000] bg-[#F2F2F2]'
                              : 'border-[#D9D9D9] bg-[#FFFFFF]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#000000]">
                                {reply.author?.displayName ?? 'Participante'}
                              </span>
                              {reply.editedAt ? <Badge variant="subtle">editado</Badge> : null}
                            </div>
                            <span className="font-mono-label text-[11px] text-[#595959]">
                              {formatUtcDateTimePtBr(reply.createdAt)} UTC
                            </span>
                          </div>

                          {editingCommentId === reply.id ? (
                            <form
                              onSubmit={(e) => void handleSaveEdit(e, reply.id)}
                              className="space-y-2"
                            >
                              <textarea
                                rows={2}
                                maxLength={HUB_COMMENT_MAX_LENGTH}
                                value={editingBody}
                                onChange={(e) => setEditingBody(e.target.value)}
                                className="w-full rounded-lg border border-[#000000] bg-[#FFFFFF] p-2 text-sm text-[#000000]"
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="submit"
                                  variant="primary"
                                  size="sm"
                                  disabled={isSavingEdit}
                                >
                                  Salvar edição
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setEditingCommentId(null)}
                                >
                                  Cancelar
                                </Button>
                              </div>
                            </form>
                          ) : (
                            <p className="whitespace-pre-wrap break-words text-sm text-[#242424]">
                              {reply.body}
                            </p>
                          )}

                          {canParticipate ? (
                            <div className="flex flex-wrap items-center gap-3">
                              {isReplyAuthor ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCommentId(reply.id);
                                    setEditingBody(reply.body ?? '');
                                  }}
                                  className="text-xs font-medium text-[#595959] underline underline-offset-4 hover:text-[#000000]"
                                >
                                  Editar
                                </button>
                              ) : null}

                              {reportedIds[reply.id] ? (
                                <span className="font-mono-label text-xs text-[#595959]">
                                  Denúncia registrada
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReportingCommentId((prev) =>
                                      prev === reply.id ? null : reply.id,
                                    );
                                    setReportReason('spam');
                                    setReportDetails('');
                                  }}
                                  className="text-xs font-medium text-[#595959] underline underline-offset-4 hover:text-[#000000]"
                                >
                                  Denunciar
                                </button>
                              )}
                            </div>
                          ) : null}

                          {reportingCommentId === reply.id ? (
                            <form
                              onSubmit={(e) => void handleReportSubmit(e, reply.id)}
                              className="rounded-lg border border-[#000000] bg-[#F2F2F2] p-3 space-y-2"
                            >
                              <select
                                aria-label="Motivo da denúncia"
                                value={reportReason}
                                onChange={(e) => setReportReason(e.target.value as ReportReason)}
                                className="min-h-[44px] w-full rounded-lg border border-[#000000] bg-[#FFFFFF] px-3 text-sm text-[#000000]"
                              >
                                {REPORT_REASON_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="submit"
                                  variant="primary"
                                  size="sm"
                                  disabled={isSubmittingReport}
                                >
                                  Confirmar denúncia
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setReportingCommentId(null)}
                                >
                                  Cancelar
                                </Button>
                              </div>
                            </form>
                          ) : null}
                        </div>
                      );
                    })}

                    {remainingRepliesCursor ? (
                      <div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={loadingRepliesRootId === thread.id}
                          onClick={() => void handleLoadMoreReplies(thread)}
                        >
                          {loadingRepliesRootId === thread.id
                            ? 'Carregando respostas...'
                            : `Ver todas (${thread.replyCount}) · mais ${remainingCount}`}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}

          {nextCursor ? (
            <div className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoadingMoreRoots}
                onClick={() => void handleLoadMoreRoots()}
              >
                {isLoadingMoreRoots ? 'Carregando conversas...' : 'Carregar mais conversas'}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
