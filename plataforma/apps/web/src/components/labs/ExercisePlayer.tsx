'use client';

import type {
  PublicExerciseDetail,
  SubmitExerciseAttemptResponse,
  TutorHintResponse,
} from '@orbyze/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ProgressBar } from '@/components/ui/progress';

interface ExercisePlayerProps {
  readonly initialExercise: PublicExerciseDetail;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `key_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export function ExercisePlayer({ initialExercise }: ExercisePlayerProps) {
  const router = useRouter();
  const [exercise, setExercise] = useState<PublicExerciseDetail>(initialExercise);
  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [reloadingRevision, setReloadingRevision] = useState(false);
  const [result, setResult] = useState<SubmitExerciseAttemptResponse | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [revisionExpired, setRevisionExpired] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [tutorHint, setTutorHint] = useState<TutorHintResponse | null>(null);
  const [tutorLevel, setTutorLevel] = useState<1 | 2>(1);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorQuestion, setTutorQuestion] = useState('');

  // Chave de idempotência por ação intencional; mantida em reenvios por falha de rede.
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const startedRevisionRef = useRef<string | null>(null);
  const startPromiseRef = useRef<Promise<void> | null>(null);

  // Registra o início explícito ao abrir a prática e garante cookie visitante assinado.
  useEffect(() => {
    const startKey = `${exercise.slug}:${exercise.revisionId}`;
    if (startedRevisionRef.current === startKey) return;
    startedRevisionRef.current = startKey;
    startPromiseRef.current = fetch(
      `/api/v1/exercises/${encodeURIComponent(exercise.slug)}/start`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({}),
        signal: AbortSignal.timeout(10000),
      },
    )
      .then(() => undefined)
      .catch(() => {
        // Falha silenciosa no start não impede leitura; POST /attempts também garante o início.
      });
  }, [exercise.slug, exercise.revisionId]);

  async function submitWithCurrentKey() {
    if (!selectedOptionId) {
      setValidationError('Selecione uma alternativa antes de conferir a resposta.');
      return;
    }

    setValidationError(null);
    setNetworkError(null);
    setRevisionExpired(false);
    setSubmitting(true);

    try {
      await startPromiseRef.current;
      const response = await fetch(
        `/api/v1/exercises/${encodeURIComponent(exercise.slug)}/attempts`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            accept: 'application/json',
            'Idempotency-Key': idempotencyKeyRef.current,
          },
          credentials: 'include',
          body: JSON.stringify({
            revisionId: exercise.revisionId,
            optionId: selectedOptionId,
          }),
        },
      );

      const payload = (await response.json().catch(() => null)) as
        SubmitExerciseAttemptResponse | { code?: string; message?: string } | null;

      if (!response.ok) {
        const errPayload = payload as { code?: string; message?: string } | null;
        if (response.status === 409 && errPayload?.code === 'REVISION_EXPIRED') {
          setRevisionExpired(true);
          setNetworkError(
            errPayload.message ??
              'Esta questão foi atualizada. Carregue a versão atual para responder.',
          );
          return;
        }
        if (response.status === 409 && errPayload?.code === 'IDEMPOTENCY_CONFLICT') {
          // Gera nova chave apenas se houve conflito explícito de idempotência
          idempotencyKeyRef.current = createIdempotencyKey();
          setNetworkError(
            errPayload.message ??
              'Detectamos uma submissão anterior diferente. Confira sua opção e envie novamente.',
          );
          return;
        }
        setNetworkError(
          errPayload?.message ??
            'Não foi possível corrigir agora. Tente novamente sem duplicar sua tentativa.',
        );
        return;
      }

      const graded = payload as SubmitExerciseAttemptResponse;
      setResult(graded);
      setExercise((prev) => ({
        ...prev,
        completed: graded.completed,
        guideProgress: graded.progress,
        attemptCount: Math.max(prev.attemptCount, graded.attemptOrder),
      }));
      router.refresh();
    } catch {
      // Mantém a mesma idempotencyKeyRef.current para reenvio seguro!
      setNetworkError(
        'Falha de conexão ao enviar sua resposta. Você pode tentar novamente com segurança — sua tentativa não será duplicada.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }
    void submitWithCurrentKey();
  }

  function handleTryAgain() {
    // Nova ação intencional -> nova chave de idempotência
    idempotencyKeyRef.current = createIdempotencyKey();
    setResult(null);
    setSelectedOptionId('');
    setNetworkError(null);
    setValidationError(null);
    setRevisionExpired(false);
  }

  async function handleRequestTutorHint(nextLevel: 1 | 2) {
    setTutorLoading(true);
    try {
      const response = await fetch('/api/v1/tutor/hints', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          exerciseId: exercise.slug,
          level: nextLevel,
          ...(tutorQuestion.trim() ? { question: tutorQuestion.trim().slice(0, 500) } : {}),
        }),
      });
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as TutorHintResponse;
      setTutorHint(data);
      setTutorLevel(nextLevel === 1 ? 2 : 2);
    } finally {
      setTutorLoading(false);
    }
  }

  async function handleReloadLatestRevision() {
    setReloadingRevision(true);
    setNetworkError(null);
    try {
      const response = await fetch(`/api/v1/exercises/${encodeURIComponent(exercise.slug)}`, {
        method: 'GET',
        headers: { accept: 'application/json' },
        credentials: 'include',
        cache: 'no-store',
      });
      if (!response.ok) {
        setNetworkError('Não foi possível carregar a versão atualizada da questão.');
        return;
      }
      const latest = (await response.json()) as PublicExerciseDetail;
      setExercise(latest);
      // Nunca reaproveita a opção antiga automaticamente após atualização de revisão
      setSelectedOptionId('');
      setResult(null);
      setRevisionExpired(false);
      idempotencyKeyRef.current = createIdempotencyKey();
    } catch {
      setNetworkError('Falha de rede ao carregar a versão atualizada.');
    } finally {
      setReloadingRevision(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Progresso da trilha */}
      {exercise.guide ? (
        <div className="border border-[#D9D9D9] bg-[#F2F2F2] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-label text-xs font-medium uppercase tracking-wider text-[#595959]">
              {exercise.guide.guideTitle} · EXERCÍCIO {exercise.guide.position} DE{' '}
              {exercise.guide.totalExercises}
            </span>
            <span
              data-testid="labs-guide-progress"
              className="font-mono-label text-xs font-bold text-[#000000]"
            >
              {exercise.guideProgress}% concluído
            </span>
          </div>
          <div className="mt-3">
            <ProgressBar
              value={exercise.guideProgress}
              max={100}
              ariaLabel={`Progresso em ${exercise.guide.guideTitle}`}
            />
          </div>
        </div>
      ) : null}

      {/* Fonte / Material de referência */}
      {exercise.sourceExcerpt ? (
        <section
          aria-labelledby="titulo-fonte-exercicio"
          className="border border-[#000000] bg-[#F2F2F2] p-6"
        >
          <p
            id="titulo-fonte-exercicio"
            className="font-mono-label text-xs font-bold uppercase tracking-widest text-[#595959]"
          >
            FONTE E HIPÓTESE PARA CONFERÊNCIA
          </p>
          <div className="mt-3 whitespace-pre-line font-sans text-base leading-relaxed text-[#000000]">
            {exercise.sourceExcerpt}
          </div>
        </section>
      ) : null}

      {/* Pergunta e alternativas */}
      <section
        aria-labelledby="titulo-pergunta-exercicio"
        className="border border-[#000000] bg-[#FFFFFF] p-6 sm:p-8"
      >
        <h2
          id="titulo-pergunta-exercicio"
          className="text-xl font-bold leading-snug text-[#000000] sm:text-2xl"
        >
          {exercise.promptMarkdown}
        </h2>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <fieldset disabled={submitting || Boolean(result) || revisionExpired}>
            <legend className="sr-only">Escolha uma alternativa</legend>
            <div className="space-y-3">
              {exercise.options.map((option) => {
                const isSelected = selectedOptionId === option.id;
                return (
                  <label
                    key={option.id}
                    className={`flex min-h-[48px] cursor-pointer items-center gap-3.5 border p-4 transition-colors ${
                      isSelected
                        ? 'border-2 border-[#000000] bg-[#F2F2F2]'
                        : 'border-[#D9D9D9] bg-[#FFFFFF] hover:border-[#000000]'
                    } ${submitting || Boolean(result) || revisionExpired ? 'cursor-default opacity-80' : ''}`}
                  >
                    <input
                      type="radio"
                      name="exercise-option"
                      value={option.id}
                      checked={isSelected}
                      onChange={() => {
                        setSelectedOptionId(option.id);
                        setValidationError(null);
                      }}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        isSelected ? 'border-[#000000]' : 'border-[#595959]'
                      }`}
                    >
                      {isSelected ? (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#000000]" />
                      ) : null}
                    </span>
                    <span className="text-base font-medium leading-snug text-[#000000]">
                      {option.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {validationError ? (
            <p role="alert" className="text-sm font-bold text-[#000000]">
              Atenção: {validationError}
            </p>
          ) : null}

          {networkError ? (
            <div
              role="alert"
              className="border-2 border-[#000000] bg-[#F2F2F2] p-4 text-sm text-[#000000]"
            >
              <p className="font-mono-label text-xs font-bold uppercase tracking-wider">
                {revisionExpired ? 'QUESTÃO ATUALIZADA' : 'ATENÇÃO'}
              </p>
              <p className="mt-1 leading-relaxed">{networkError}</p>
              {revisionExpired ? (
                <button
                  type="button"
                  onClick={handleReloadLatestRevision}
                  disabled={reloadingRevision}
                  className="mt-3 min-h-[44px] cursor-pointer bg-[#000000] px-4 py-2 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424] disabled:opacity-60"
                >
                  {reloadingRevision ? 'Carregando...' : 'Carregar versão atual'}
                </button>
              ) : null}
            </div>
          ) : null}

          {!result && !revisionExpired ? (
            <div className="pt-2 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] w-full cursor-pointer bg-[#000000] px-6 py-3 text-base font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {submitting ? 'Conferindo...' : 'Conferir resposta'}
                </button>

                <button
                  type="button"
                  disabled={tutorLoading}
                  onClick={() => void handleRequestTutorHint(tutorLevel)}
                  data-testid="tutor-hint-button"
                  className="min-h-[44px] w-full cursor-pointer border border-[#000000] bg-[#FFFFFF] px-5 py-3 text-sm font-bold text-[#000000] transition-colors hover:bg-[#F2F2F2] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {tutorLoading
                    ? 'Buscando pista...'
                    : tutorHint && tutorLevel === 2
                      ? 'Pedir pergunta sobre a evidência'
                      : 'Pedir uma pista'}
                </button>
              </div>

              <div>
                <label
                  htmlFor="tutor-question-input"
                  className="block font-mono-label text-[11px] uppercase tracking-wider text-[#595959]"
                >
                  Dúvida opcional sobre o trecho (até 500 caracteres)
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="tutor-question-input"
                    type="text"
                    maxLength={500}
                    value={tutorQuestion}
                    onChange={(e) => setTutorQuestion(e.target.value)}
                    placeholder="Ex.: Onde está a frase que menciona sexta-feira?"
                    className="min-h-[44px] flex-1 border border-[#D9D9D9] bg-[#FFFFFF] px-3 py-2 text-sm text-[#000000] focus:border-[#000000] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ) : null}
        </form>

        {tutorHint ? (
          <div
            role="region"
            aria-label="Orientação do tutor"
            data-testid="tutor-hint-panel"
            className="mt-6 border border-[#000000] bg-[#F2F2F2] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
                TUTOR ORBYZE · {tutorHint.mode === 'grounded' ? 'COM FONTES' : 'MODO LOCAL'} · NÍVEL{' '}
                {tutorHint.level}
              </span>
              {tutorHint.reason === 'insufficient_evidence' ? (
                <span className="font-mono-label text-[11px] uppercase text-[#595959]">
                  EVIDÊNCIA INSUFICIENTE
                </span>
              ) : null}
            </div>

            <p className="text-base font-medium leading-relaxed text-[#000000]">{tutorHint.hint}</p>

            {tutorHint.sources.length > 0 ? (
              <ul className="space-y-2 border-t border-[#D9D9D9] pt-3">
                {tutorHint.sources.map((src, idx) => (
                  <li
                    key={`${src.lessonId}-${src.anchor}-${idx}`}
                    className="text-sm text-[#242424]"
                  >
                    <p className="italic">&ldquo;{src.excerpt}&rdquo;</p>
                    <Link
                      href={src.url}
                      className="mt-1 inline-block font-mono-label text-xs font-bold text-[#000000] underline underline-offset-4"
                    >
                      Ver seção na aula ({src.anchor}) →
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {/* Justificativa logo abaixo da pergunta e anunciada ao leitor de tela */}
        {result ? (
          <div
            ref={feedbackRef}
            role="status"
            aria-live="polite"
            data-testid="labs-attempt-feedback"
            className="mt-6 border-2 border-[#000000] bg-[#F2F2F2] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
                {result.correct ? 'RESPOSTA CORRETA' : 'RESPOSTA INCORRETA'} · TENTATIVA{' '}
                {result.attemptOrder}
              </span>
              <span className="font-mono-label text-xs text-[#595959]">
                Progresso da trilha: {result.progress}%
              </span>
            </div>

            <p className="mt-3 text-base font-medium leading-relaxed text-[#000000]">
              {result.explanation}
            </p>

            {!result.correct && result.hint ? (
              <p className="mt-3 border-t border-[#D9D9D9] pt-3 text-sm text-[#595959]">
                <strong className="text-[#000000]">Pista:</strong> {result.hint}
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleTryAgain}
                className="min-h-[44px] cursor-pointer border border-[#000000] bg-[#FFFFFF] px-5 py-2.5 text-sm font-bold text-[#000000] transition-colors hover:bg-[#E5E5E5]"
              >
                Tentar novamente
              </button>

              <Link
                href={result.nextAction.href}
                className="inline-flex min-h-[44px] items-center justify-center bg-[#000000] px-5 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424]"
              >
                {result.nextAction.label} →
              </Link>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
