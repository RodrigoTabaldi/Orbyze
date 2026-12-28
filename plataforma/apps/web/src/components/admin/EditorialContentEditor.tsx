'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createOrbyzePublicClient,
  type AdminContentDetail,
  type ApiErrorResponse,
  type EditorialReferencesResponse,
} from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  extractPlainTextFromTiptapJson,
  KIND_LABELS,
  PUBLIC_STATUS_LABELS,
  REVISION_STATE_LABELS,
} from '@/lib/admin-editorial-shared';
import { TiptapEditorialEditor } from './TiptapEditorialEditor';

type ContentKind = 'ARTICLE' | 'CONCEPT' | 'GUIDE' | 'EXERCISE' | 'TOOL';

interface ArticleSourceDraft {
  label: string;
  url: string;
}

interface LessonDraft {
  id?: string;
  position: number;
  kind: 'CONCEPT_LINK' | 'WORKED_EXAMPLE' | 'EXPLANATION' | 'CHECKLIST';
  title: string;
  bodyMarkdown: string;
  destinationContentId: string;
}

interface GuideExerciseDraft {
  position: number;
  exerciseContentId: string;
}

interface ExerciseOptionDraft {
  id: string;
  label: string;
}

interface ConceptEdgeDraft {
  toConceptId: string;
  kind: 'PREREQUISITE' | 'RELATED' | 'PART_OF' | 'APPLIED_IN';
  label: string;
}

interface EditorFormState {
  kind: ContentKind;
  title: string;
  slug: string;
  topic: string;
  summary: string;
  document: Record<string, unknown>;
  // ARTICLE
  sources: ArticleSourceDraft[];
  authorName: string;
  sourceDate: string;
  relatedConceptId: string;
  relatedGuideId: string;
  // CONCEPT
  definitionBeginner: string;
  definitionPro: string;
  definitionDev: string;
  nextGuideId: string;
  edges: ConceptEdgeDraft[];
  // GUIDE
  objective: string;
  level: string;
  deliverable: string;
  estimatedMinutes: number;
  lessons: LessonDraft[];
  exercises: GuideExerciseDraft[];
  // EXERCISE
  sourceExcerpt: string;
  options: ExerciseOptionDraft[];
  correctOptionId: string;
  hintText: string;
  explanationMarkdown: string;
  difficulty: string;
  // TOOL
  vendor: string;
  websiteUrl: string;
  pricingModel: string;
  supportsPortuguese: boolean;
  availableInBrazil: boolean;
  openSource: boolean;
  localExecution: boolean;
  hasApi: boolean;
  tasksText: string;
  limitsSummary: string;
  lastVerifiedAt: string;
}

const EMPTY_DOC: Record<string, unknown> = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [] }],
};

function buildInitialFormState(
  detail: AdminContentDetail | null,
  defaultKind: ContentKind,
  actorName: string,
): EditorFormState {
  if (!detail) {
    return {
      kind: defaultKind,
      title: '',
      slug: '',
      topic: 'trabalho',
      summary: '',
      document: EMPTY_DOC,
      sources: [{ label: '', url: '' }],
      authorName: actorName,
      sourceDate: new Date().toISOString().slice(0, 10),
      relatedConceptId: '',
      relatedGuideId: '',
      definitionBeginner: '',
      definitionPro: '',
      definitionDev: '',
      nextGuideId: '',
      edges: [],
      objective: '',
      level: 'iniciante',
      deliverable: '',
      estimatedMinutes: 15,
      lessons: [
        {
          position: 1,
          kind: 'EXPLANATION',
          title: 'Introdução prática',
          bodyMarkdown: '',
          destinationContentId: '',
        },
      ],
      exercises: [],
      sourceExcerpt: '',
      options: [
        { id: 'opt_1', label: '' },
        { id: 'opt_2', label: '' },
      ],
      correctOptionId: 'opt_1',
      hintText: '',
      explanationMarkdown: '',
      difficulty: 'basico',
      vendor: '',
      websiteUrl: '',
      pricingModel: 'freemium',
      supportsPortuguese: true,
      availableInBrazil: true,
      openSource: false,
      localExecution: false,
      hasApi: false,
      tasksText: '',
      limitsSummary: '',
      lastVerifiedAt: new Date().toISOString().slice(0, 10),
    };
  }

  const p = detail.workingRevision.payload as Record<string, unknown>;
  const article = (p.article ?? {}) as Record<string, unknown>;
  const concept = (p.concept ?? {}) as Record<string, unknown>;
  const guide = (p.guide ?? {}) as Record<string, unknown>;
  const exercise = (p.exercise ?? {}) as Record<string, unknown>;
  const tool = (p.tool ?? {}) as Record<string, unknown>;

  const rawSources = Array.isArray(article.sources)
    ? (article.sources as Array<{ label?: string; url?: string }>).map((s) => ({
        label: s.label ?? '',
        url: s.url ?? '',
      }))
    : [];

  const rawLessons = Array.isArray(guide.lessons)
    ? (guide.lessons as Array<Record<string, unknown>>).map((l, idx) => ({
        id: typeof l.id === 'string' ? l.id : undefined,
        position: typeof l.position === 'number' ? l.position : idx + 1,
        kind: (typeof l.kind === 'string' ? l.kind : 'EXPLANATION') as LessonDraft['kind'],
        title: typeof l.title === 'string' ? l.title : '',
        bodyMarkdown: typeof l.bodyMarkdown === 'string' ? l.bodyMarkdown : '',
        destinationContentId:
          typeof l.destinationContentId === 'string' ? l.destinationContentId : '',
      }))
    : [];

  const rawGuideEx = Array.isArray(guide.exercises)
    ? (guide.exercises as Array<Record<string, unknown>>).map((e, idx) => ({
        position: typeof e.position === 'number' ? e.position : idx + 1,
        exerciseContentId: typeof e.exerciseContentId === 'string' ? e.exerciseContentId : '',
      }))
    : [];

  const rawOptions = Array.isArray(exercise.options)
    ? (exercise.options as Array<Record<string, unknown>>).map((o, idx) => ({
        id: typeof o.id === 'string' ? o.id : `opt_${idx + 1}`,
        label: typeof o.label === 'string' ? o.label : '',
      }))
    : [];

  const rawEdges = Array.isArray(concept.edges)
    ? (concept.edges as Array<Record<string, unknown>>).map((ed) => ({
        toConceptId: typeof ed.toConceptId === 'string' ? ed.toConceptId : '',
        kind: (typeof ed.kind === 'string' ? ed.kind : 'RELATED') as ConceptEdgeDraft['kind'],
        label: typeof ed.label === 'string' ? ed.label : '',
      }))
    : [];

  return {
    kind: detail.kind as ContentKind,
    title: detail.workingRevision.title,
    slug: detail.slug,
    topic: detail.topic ?? '',
    summary: detail.workingRevision.summary ?? '',
    document: detail.workingRevision.document ?? EMPTY_DOC,
    sources: rawSources.length > 0 ? rawSources : [{ label: '', url: '' }],
    authorName: typeof article.authorName === 'string' ? article.authorName : actorName,
    sourceDate:
      typeof article.sourceDate === 'string' && article.sourceDate
        ? article.sourceDate.slice(0, 10)
        : '',
    relatedConceptId: typeof article.relatedConceptId === 'string' ? article.relatedConceptId : '',
    relatedGuideId: typeof article.relatedGuideId === 'string' ? article.relatedGuideId : '',
    definitionBeginner:
      typeof concept.definitionBeginner === 'string' ? concept.definitionBeginner : '',
    definitionPro: typeof concept.definitionPro === 'string' ? concept.definitionPro : '',
    definitionDev: typeof concept.definitionDev === 'string' ? concept.definitionDev : '',
    nextGuideId: typeof concept.nextGuideId === 'string' ? concept.nextGuideId : '',
    edges: rawEdges,
    objective: typeof guide.objective === 'string' ? guide.objective : '',
    level: typeof guide.level === 'string' ? guide.level : 'iniciante',
    deliverable: typeof guide.deliverable === 'string' ? guide.deliverable : '',
    estimatedMinutes: typeof guide.estimatedMinutes === 'number' ? guide.estimatedMinutes : 15,
    lessons: rawLessons,
    exercises: rawGuideEx,
    sourceExcerpt: typeof exercise.sourceExcerpt === 'string' ? exercise.sourceExcerpt : '',
    options:
      rawOptions.length > 0
        ? rawOptions
        : [
            { id: 'opt_1', label: '' },
            { id: 'opt_2', label: '' },
          ],
    correctOptionId:
      typeof exercise.correctOptionId === 'string' ? exercise.correctOptionId : 'opt_1',
    hintText: typeof exercise.hintText === 'string' ? exercise.hintText : '',
    explanationMarkdown:
      typeof exercise.explanationMarkdown === 'string' ? exercise.explanationMarkdown : '',
    difficulty: typeof exercise.difficulty === 'string' ? exercise.difficulty : 'basico',
    vendor: typeof tool.vendor === 'string' ? tool.vendor : '',
    websiteUrl: typeof tool.websiteUrl === 'string' ? tool.websiteUrl : '',
    pricingModel: typeof tool.pricingModel === 'string' ? tool.pricingModel : 'freemium',
    supportsPortuguese: Boolean(tool.supportsPortuguese ?? true),
    availableInBrazil: Boolean(tool.availableInBrazil ?? true),
    openSource: Boolean(tool.openSource ?? false),
    localExecution: Boolean(tool.localExecution ?? false),
    hasApi: Boolean(tool.hasApi ?? false),
    tasksText: Array.isArray(tool.tasks) ? (tool.tasks as string[]).join(', ') : '',
    limitsSummary: typeof tool.limitsSummary === 'string' ? tool.limitsSummary : '',
    lastVerifiedAt:
      typeof tool.lastVerifiedAt === 'string' && tool.lastVerifiedAt
        ? tool.lastVerifiedAt.slice(0, 10)
        : '',
  };
}

function buildApiPayloadFromState(form: EditorFormState): Record<string, unknown> {
  const base: Record<string, unknown> = {
    kind: form.kind,
    title: form.title,
    slug: form.slug,
    topic: form.topic || null,
    summary: form.summary || null,
    document: form.document,
  };

  if (form.kind === 'ARTICLE') {
    base.article = {
      sources: form.sources
        .filter((s) => s.label.trim() || s.url.trim())
        .map((s) => ({ label: s.label.trim(), url: s.url.trim() })),
      authorName: form.authorName,
      sourceDate: form.sourceDate
        ? new Date(`${form.sourceDate}T12:00:00.000Z`).toISOString()
        : null,
      relatedConceptId: form.relatedConceptId || null,
      relatedGuideId: form.relatedGuideId || null,
    };
  } else if (form.kind === 'CONCEPT') {
    base.concept = {
      definitionBeginner: form.definitionBeginner,
      definitionPro: form.definitionPro,
      definitionDev: form.definitionDev,
      nextGuideId: form.nextGuideId || null,
      edges: form.edges.filter((e) => e.toConceptId),
    };
  } else if (form.kind === 'GUIDE') {
    base.guide = {
      objective: form.objective,
      level: form.level,
      deliverable: form.deliverable,
      estimatedMinutes: Number(form.estimatedMinutes) || 15,
      lessons: form.lessons,
      exercises: form.exercises.filter((e) => e.exerciseContentId),
    };
  } else if (form.kind === 'EXERCISE') {
    base.exercise = {
      sourceExcerpt: form.sourceExcerpt || null,
      options: form.options,
      correctOptionId: form.correctOptionId,
      hintText: form.hintText || null,
      explanationMarkdown: form.explanationMarkdown,
      difficulty: form.difficulty,
    };
  } else if (form.kind === 'TOOL') {
    base.tool = {
      vendor: form.vendor,
      websiteUrl: form.websiteUrl,
      pricingModel: form.pricingModel,
      supportsPortuguese: form.supportsPortuguese,
      availableInBrazil: form.availableInBrazil,
      openSource: form.openSource,
      localExecution: form.localExecution,
      hasApi: form.hasApi,
      tasks: form.tasksText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      limitsSummary: form.limitsSummary,
      lastVerifiedAt: form.lastVerifiedAt
        ? new Date(`${form.lastVerifiedAt}T12:00:00.000Z`).toISOString()
        : null,
    };
  }

  return base;
}

export interface EditorialContentEditorProps {
  initialDetail: AdminContentDetail | null;
  defaultKind?: ContentKind;
  actorName: string;
  references: EditorialReferencesResponse;
}

export function EditorialContentEditor({
  initialDetail,
  defaultKind = 'ARTICLE',
  actorName,
  references,
}: EditorialContentEditorProps) {
  const router = useRouter();
  const [detail, setDetail] = React.useState<AdminContentDetail | null>(initialDetail);
  const [form, setForm] = React.useState<EditorFormState>(() =>
    buildInitialFormState(initialDetail, defaultKind, actorName),
  );
  const [lastSavedAt, setLastSavedAt] = React.useState<string | null>(
    initialDetail?.workingRevision.createdAt ?? null,
  );
  const [isBusy, setIsBusy] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorResponse, setErrorResponse] = React.useState<ApiErrorResponse | null>(null);
  const [fallbackError, setFallbackError] = React.useState<string | null>(null);
  const [conflictSnapshot, setConflictSnapshot] = React.useState<Record<string, unknown> | null>(
    null,
  );
  const [copiedLocal, setCopiedLocal] = React.useState(false);
  const [archiveReason, setArchiveReason] = React.useState('');
  const [showArchiveBox, setShowArchiveBox] = React.useState(false);
  const [transitionComment, setTransitionComment] = React.useState('');

  const client = React.useMemo(() => createOrbyzePublicClient({ baseUrl: '' }), []);
  const observedVersion = detail?.currentVersion ?? 1;
  const workingState = detail?.workingRevision.editorialState ?? 'DRAFT';
  const isFormReadOnly = Boolean(
    detail && (workingState === 'IN_REVIEW' || detail.publicStatus === 'ARCHIVED'),
  );

  function clearFeedback() {
    setStatusMessage(null);
    setErrorResponse(null);
    setFallbackError(null);
    setConflictSnapshot(null);
    setCopiedLocal(false);
  }

  function handleApiFailure(error: ApiErrorResponse | null, message: string) {
    setErrorResponse(error);
    setFallbackError(message);
    if (error?.code === 'REVISION_CONFLICT' && error.currentSnapshot) {
      setConflictSnapshot(error.currentSnapshot);
    }
  }

  async function handleSaveDraft(e?: React.FormEvent) {
    if (e) {
      e.preventDefault();
    }
    clearFeedback();
    setIsBusy(true);

    const payload = buildApiPayloadFromState(form);

    if (!detail) {
      const res = await client.createAdminContent(payload, { credentials: 'include' });
      setIsBusy(false);
      if (!res.ok) {
        handleApiFailure(res.error, res.errorMessage);
        return;
      }
      setDetail(res.data);
      setLastSavedAt(res.data.workingRevision.createdAt);
      setStatusMessage('Rascunho criado com sucesso.');
      router.replace(`/admin/conteudos/${res.data.id}`);
      return;
    }

    const res = await client.saveAdminContentRevision(
      detail.id,
      {
        baseVersion: observedVersion,
        changes: payload,
        comment: transitionComment.trim() || undefined,
      },
      { credentials: 'include' },
    );
    setIsBusy(false);
    if (!res.ok) {
      handleApiFailure(res.error, res.errorMessage);
      return;
    }
    setDetail(res.data);
    setForm(buildInitialFormState(res.data, form.kind, actorName));
    setLastSavedAt(res.data.workingRevision.createdAt);
    setTransitionComment('');
    setStatusMessage(`Nova revisão v${res.data.currentVersion} salva em rascunho.`);
  }

  async function handleSubmitForReview() {
    if (!detail) {
      return;
    }
    clearFeedback();
    setIsBusy(true);
    const res = await client.submitAdminContentRevision(
      detail.id,
      {
        revisionId: detail.workingRevision.id,
        comment: transitionComment.trim() || undefined,
      },
      { credentials: 'include' },
    );
    setIsBusy(false);
    if (!res.ok) {
      handleApiFailure(res.error, res.errorMessage);
      return;
    }
    setDetail(res.data);
    setTransitionComment('');
    setStatusMessage('Revisão validada e enviada para análise editorial (IN_REVIEW).');
  }

  async function handleReturnToDraft() {
    if (!detail) {
      return;
    }
    clearFeedback();
    setIsBusy(true);
    const res = await client.returnAdminContentToDraft(
      detail.id,
      {
        revisionId: detail.workingRevision.id,
        comment: transitionComment.trim() || undefined,
      },
      { credentials: 'include' },
    );
    setIsBusy(false);
    if (!res.ok) {
      handleApiFailure(res.error, res.errorMessage);
      return;
    }
    setDetail(res.data);
    setTransitionComment('');
    setStatusMessage('Revisão devolvida para rascunho.');
  }

  async function handlePublish() {
    if (!detail) {
      return;
    }
    clearFeedback();
    setIsBusy(true);
    const res = await client.publishAdminContentRevision(
      detail.id,
      {
        revisionId: detail.workingRevision.id,
        version: detail.currentVersion,
        comment: transitionComment.trim() || undefined,
      },
      { credentials: 'include' },
    );
    setIsBusy(false);
    if (!res.ok) {
      handleApiFailure(res.error, res.errorMessage);
      return;
    }
    setDetail(res.data.content);
    setTransitionComment('');
    setStatusMessage(
      `Revisão publicada! Evento durável ${res.data.eventId} registrado para atualização de busca e páginas.`,
    );
  }

  async function handleArchive() {
    if (!detail) {
      return;
    }
    clearFeedback();
    setIsBusy(true);
    const res = await client.archiveAdminContent(
      detail.id,
      {
        reason: archiveReason,
        version: detail.currentVersion,
      },
      { credentials: 'include' },
    );
    setIsBusy(false);
    if (!res.ok) {
      handleApiFailure(res.error, res.errorMessage);
      return;
    }
    setDetail(res.data.content);
    setShowArchiveBox(false);
    setArchiveReason('');
    setStatusMessage(`Conteúdo arquivado. Evento ${res.data.eventId} registrado.`);
  }

  async function handleRestoreDraft() {
    if (!detail) {
      return;
    }
    clearFeedback();
    setIsBusy(true);
    const res = await client.restoreAdminContentToDraft(
      detail.id,
      { comment: transitionComment.trim() || undefined },
      { credentials: 'include' },
    );
    setIsBusy(false);
    if (!res.ok) {
      handleApiFailure(res.error, res.errorMessage);
      return;
    }
    setDetail(res.data);
    setForm(buildInitialFormState(res.data, form.kind, actorName));
    setStatusMessage(`Conteúdo reaberto em rascunho (v${res.data.currentVersion}).`);
  }

  async function handleReloadLatestAfterConflict() {
    if (!detail) {
      return;
    }
    setIsBusy(true);
    const res = await client.getAdminContentDetail(detail.id, { credentials: 'include' });
    setIsBusy(false);
    if (res.ok) {
      setDetail(res.data);
      setForm(buildInitialFormState(res.data, form.kind, actorName));
      clearFeedback();
      setStatusMessage(`Versão v${res.data.currentVersion} recarregada do servidor.`);
    }
  }

  async function handleCopyLocalText() {
    const localBody = extractPlainTextFromTiptapJson(form.document);
    const textBundle = [
      `Título: ${form.title}`,
      `Slug: ${form.slug}`,
      `Resumo: ${form.summary}`,
      `Corpo:\n${localBody}`,
    ].join('\n\n');

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(textBundle);
      }
      setCopiedLocal(true);
    } catch {
      setCopiedLocal(true);
    }
  }

  const transitionsByAction = React.useMemo(() => {
    const map = new Map<string, { allowed: boolean; disabledReason: string | null }>();
    for (const t of detail?.availableTransitions ?? []) {
      map.set(t.action, { allowed: t.allowed, disabledReason: t.disabledReason });
    }
    return map;
  }, [detail]);

  const localPlainBody = React.useMemo(
    () => extractPlainTextFromTiptapJson(form.document).trim(),
    [form.document],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D9D9D9] pb-4">
        <div>
          <Link
            href="/admin/conteudos"
            className="font-mono-label text-xs uppercase text-[#595959] underline underline-offset-4"
          >
            ← Voltar para conteúdos
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-[#000000]">
            {detail ? `Editar: ${detail.workingRevision.title}` : 'Novo conteúdo editorial'}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#595959]">
            <Badge>{KIND_LABELS[form.kind] ?? form.kind}</Badge>
            {detail ? (
              <>
                <Badge variant="outline">
                  Público: {PUBLIC_STATUS_LABELS[detail.publicStatus] ?? detail.publicStatus}
                </Badge>
                <Badge variant="outline">
                  Trabalho: v{detail.currentVersion} ·{' '}
                  {REVISION_STATE_LABELS[workingState] ?? workingState}
                </Badge>
              </>
            ) : null}
            <span className="font-mono-label">
              Último salvamento:{' '}
              {lastSavedAt
                ? new Intl.DateTimeFormat('pt-BR', {
                    dateStyle: 'short',
                    timeStyle: 'medium',
                    timeZone: 'UTC',
                  }).format(new Date(lastSavedAt))
                : 'Ainda não salvo'}
            </span>
          </div>
        </div>

        {detail ? (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/admin/conteudos/${detail.id}/previa`}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#000000] px-5 py-2 text-sm font-bold text-[#000000] hover:bg-[#F2F2F2]"
            >
              Prévia e comparação
            </Link>
          </div>
        ) : null}
      </div>

      {statusMessage ? (
        <Alert tone="success" title="Operação editorial concluída">
          {statusMessage}
        </Alert>
      ) : null}

      {conflictSnapshot ? (
        <Alert tone="error" title="Conflito de edição detectado (409)">
          <div className="space-y-3 text-sm">
            <p>
              {errorResponse?.message ??
                'Outro editor salvou uma revisão mais recente enquanto você editava. Seu texto local foi preservado abaixo.'}
            </p>
            <div className="grid gap-3 rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] p-3 md:grid-cols-2">
              <div>
                <p className="font-mono-label text-xs font-bold uppercase text-[#595959]">
                  Seu texto local (não descartado)
                </p>
                <p className="mt-1 text-xs">
                  <strong>Título:</strong> {form.title}
                </p>
                <p className="mt-1 text-xs">
                  <strong>Resumo:</strong> {form.summary || '(vazio)'}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-xs">
                  <strong>Corpo:</strong> {localPlainBody || '(vazio)'}
                </p>
              </div>
              <div>
                <p className="font-mono-label text-xs font-bold uppercase text-[#595959]">
                  Versão atual no servidor (v{String(conflictSnapshot.version ?? '')})
                </p>
                <p className="mt-1 text-xs">
                  <strong>Título:</strong> {String(conflictSnapshot.title ?? '')}
                </p>
                <p className="mt-1 text-xs">
                  <strong>Resumo:</strong> {String(conflictSnapshot.summary ?? '(vazio)')}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-xs">
                  <strong>Corpo:</strong> {String(conflictSnapshot.bodyText ?? '(vazio)')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={handleCopyLocalText}>
                {copiedLocal ? 'Texto local copiado!' : 'Copiar texto local'}
              </Button>
              <Button type="button" variant="primary" onClick={handleReloadLatestAfterConflict}>
                Recarregar versão atual
              </Button>
            </div>
          </div>
        </Alert>
      ) : fallbackError ? (
        <Alert tone="error" title={errorResponse?.code ?? 'Erro de validação'}>
          <p>{fallbackError}</p>
          {errorResponse?.details && errorResponse.details.length > 0 ? (
            <ul className="mt-2 list-disc pl-5 text-xs">
              {errorResponse.details.map((d, idx) => (
                <li key={`${d.field}-${idx}`}>
                  <code>{d.field}</code>: {d.message}
                </li>
              ))}
            </ul>
          ) : null}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSaveDraft} className="space-y-6 lg:col-span-8">
          <Card className="space-y-4 p-6">
            {!detail ? (
              <div>
                <label htmlFor="ed-kind" className="block text-sm font-bold text-[#000000]">
                  Tipo de conteúdo
                </label>
                <select
                  id="ed-kind"
                  value={form.kind}
                  onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value as ContentKind }))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-3 text-sm"
                >
                  {Object.entries(KIND_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <Input
              id="ed-title"
              label="Título"
              value={form.title}
              disabled={isFormReadOnly}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Ex.: Como conferir uma ata resumida por IA"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="ed-slug"
                label="Slug (URL única por tipo)"
                value={form.slug}
                disabled={isFormReadOnly}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))}
                placeholder="ex.: como-conferir-uma-ata"
              />

              <div>
                <label htmlFor="ed-topic" className="block text-sm font-bold text-[#000000]">
                  Tema
                </label>
                <select
                  id="ed-topic"
                  value={form.topic}
                  disabled={isFormReadOnly}
                  onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-3 text-sm"
                >
                  <option value="">Sem tema</option>
                  {references.topics.map((t) => (
                    <option key={t.slug} value={t.slug}>
                      {t.name} ({t.slug})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ed-summary" className="block text-sm font-bold text-[#000000]">
                Resumo autoral
              </label>
              <textarea
                id="ed-summary"
                rows={2}
                disabled={isFormReadOnly}
                value={form.summary}
                onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#D9D9D9] p-3 text-sm text-[#000000]"
                placeholder="Síntese objetiva exibida nas listagens e cartões."
              />
            </div>

            <TiptapEditorialEditor
              value={form.document}
              disabled={isFormReadOnly}
              onChange={(nextDoc) => setForm((f) => ({ ...f, document: nextDoc }))}
            />
          </Card>

          {/* Formulário específico por tipo */}
          {form.kind === 'ARTICLE' ? (
            <Card className="space-y-4 p-6">
              <h2 className="text-lg font-bold text-[#000000]">Campos do artigo (Radar)</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="art-author"
                  label="Autoria visível"
                  disabled={isFormReadOnly}
                  value={form.authorName}
                  onChange={(e) => setForm((f) => ({ ...f, authorName: e.target.value }))}
                />
                <Input
                  id="art-date"
                  type="date"
                  label="Data da fonte / fato"
                  disabled={isFormReadOnly}
                  value={form.sourceDate}
                  onChange={(e) => setForm((f) => ({ ...f, sourceDate: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#000000]">Fontes verificáveis</span>
                  {!isFormReadOnly ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setForm((f) => ({ ...f, sources: [...f.sources, { label: '', url: '' }] }))
                      }
                    >
                      + Adicionar fonte
                    </Button>
                  ) : null}
                </div>
                {form.sources.map((src, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-5">
                    <input
                      type="text"
                      disabled={isFormReadOnly}
                      value={src.label}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          sources: f.sources.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item,
                          ),
                        }))
                      }
                      placeholder="Rótulo da fonte"
                      className="min-h-[40px] rounded-lg border border-[#D9D9D9] px-3 text-sm sm:col-span-2"
                    />
                    <input
                      type="url"
                      disabled={isFormReadOnly}
                      value={src.url}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          sources: f.sources.map((item, i) =>
                            i === idx ? { ...item, url: e.target.value } : item,
                          ),
                        }))
                      }
                      placeholder="https://..."
                      className="min-h-[40px] rounded-lg border border-[#D9D9D9] px-3 text-sm sm:col-span-2"
                    />
                    {!isFormReadOnly ? (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            sources: f.sources.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        Remover
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {form.kind === 'CONCEPT' ? (
            <Card className="space-y-4 p-6">
              <h2 className="text-lg font-bold text-[#000000]">Campos do conceito (Atlas)</h2>
              <Input
                id="con-beg"
                label="Explicação para iniciantes"
                disabled={isFormReadOnly}
                value={form.definitionBeginner}
                onChange={(e) => setForm((f) => ({ ...f, definitionBeginner: e.target.value }))}
              />
              <Input
                id="con-pro"
                label="Explicação para profissionais"
                disabled={isFormReadOnly}
                value={form.definitionPro}
                onChange={(e) => setForm((f) => ({ ...f, definitionPro: e.target.value }))}
              />
              <Input
                id="con-dev"
                label="Explicação para desenvolvedores"
                disabled={isFormReadOnly}
                value={form.definitionDev}
                onChange={(e) => setForm((f) => ({ ...f, definitionDev: e.target.value }))}
              />
            </Card>
          ) : null}

          {form.kind === 'GUIDE' ? (
            <Card className="space-y-4 p-6">
              <h2 className="text-lg font-bold text-[#000000]">Campos do guia e aulas (Academy)</h2>
              <Input
                id="gui-obj"
                label="Objetivo do guia"
                disabled={isFormReadOnly}
                value={form.objective}
                onChange={(e) => setForm((f) => ({ ...f, objective: e.target.value }))}
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  id="gui-lvl"
                  label="Nível"
                  disabled={isFormReadOnly}
                  value={form.level}
                  onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))}
                />
                <Input
                  id="gui-del"
                  label="Entrega prática"
                  disabled={isFormReadOnly}
                  value={form.deliverable}
                  onChange={(e) => setForm((f) => ({ ...f, deliverable: e.target.value }))}
                />
                <Input
                  id="gui-min"
                  type="number"
                  label="Duração (min)"
                  disabled={isFormReadOnly}
                  value={String(form.estimatedMinutes)}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, estimatedMinutes: Number(e.target.value) || 15 }))
                  }
                />
              </div>

              <div className="space-y-3 border-t border-[#D9D9D9] pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#000000]">Aulas ordenadas</span>
                  {!isFormReadOnly ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          lessons: [
                            ...f.lessons,
                            {
                              position: f.lessons.length + 1,
                              kind: 'EXPLANATION',
                              title: '',
                              bodyMarkdown: '',
                              destinationContentId: '',
                            },
                          ],
                        }))
                      }
                    >
                      + Adicionar aula
                    </Button>
                  ) : null}
                </div>
                {form.lessons.map((lesson, idx) => (
                  <div key={idx} className="space-y-2 rounded-lg border border-[#D9D9D9] p-3">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        disabled={isFormReadOnly}
                        value={lesson.title}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            lessons: f.lessons.map((l, i) =>
                              i === idx ? { ...l, title: e.target.value } : l,
                            ),
                          }))
                        }
                        placeholder="Título da aula"
                        className="min-h-[38px] rounded border border-[#D9D9D9] px-2.5 text-sm sm:col-span-2"
                      />
                      <select
                        disabled={isFormReadOnly}
                        value={lesson.destinationContentId}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            lessons: f.lessons.map((l, i) =>
                              i === idx ? { ...l, destinationContentId: e.target.value } : l,
                            ),
                          }))
                        }
                        className="min-h-[38px] rounded border border-[#D9D9D9] bg-[#FFFFFF] px-2 text-xs"
                      >
                        <option value="">Sem destino vinculado</option>
                        {references.exercises.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            Exercício: {ex.title}
                          </option>
                        ))}
                        {references.concepts.map((c) => (
                          <option key={c.id} value={c.id}>
                            Conceito: {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      disabled={isFormReadOnly}
                      value={lesson.bodyMarkdown}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          lessons: f.lessons.map((l, i) =>
                            i === idx ? { ...l, bodyMarkdown: e.target.value } : l,
                          ),
                        }))
                      }
                      placeholder="Conteúdo da aula..."
                      className="w-full rounded border border-[#D9D9D9] p-2 text-sm"
                    />
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {form.kind === 'EXERCISE' ? (
            <Card className="space-y-4 p-6">
              <h2 className="text-lg font-bold text-[#000000]">
                Alternativas e gabarito privado (Labs)
              </h2>
              <Input
                id="ex-excerpt"
                label="Trecho / fonte de referência"
                disabled={isFormReadOnly}
                value={form.sourceExcerpt}
                onChange={(e) => setForm((f) => ({ ...f, sourceExcerpt: e.target.value }))}
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#000000]">Alternativas</span>
                  {!isFormReadOnly ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          options: [...f.options, { id: `opt_${f.options.length + 1}`, label: '' }],
                        }))
                      }
                    >
                      + Alternativa
                    </Button>
                  ) : null}
                </div>
                {form.options.map((opt, idx) => (
                  <div key={opt.id} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correctOptionId"
                      disabled={isFormReadOnly}
                      checked={form.correctOptionId === opt.id}
                      onChange={() => setForm((f) => ({ ...f, correctOptionId: opt.id }))}
                      aria-label={`Marcar ${opt.id} como gabarito privado`}
                    />
                    <input
                      type="text"
                      disabled={isFormReadOnly}
                      value={opt.label}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          options: f.options.map((o, i) =>
                            i === idx ? { ...o, label: e.target.value } : o,
                          ),
                        }))
                      }
                      placeholder={`Texto da alternativa ${idx + 1}`}
                      className="min-h-[40px] flex-1 rounded-lg border border-[#D9D9D9] px-3 text-sm"
                    />
                  </div>
                ))}
              </div>

              <Input
                id="ex-hint"
                label="Pista orientadora"
                disabled={isFormReadOnly}
                value={form.hintText}
                onChange={(e) => setForm((f) => ({ ...f, hintText: e.target.value }))}
              />
              <div>
                <label htmlFor="ex-expl" className="block text-sm font-bold text-[#000000]">
                  Justificativa privada da correção
                </label>
                <textarea
                  id="ex-expl"
                  rows={3}
                  disabled={isFormReadOnly}
                  value={form.explanationMarkdown}
                  onChange={(e) => setForm((f) => ({ ...f, explanationMarkdown: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#D9D9D9] p-3 text-sm"
                />
              </div>
            </Card>
          ) : null}

          {form.kind === 'TOOL' ? (
            <Card className="space-y-4 p-6">
              <h2 className="text-lg font-bold text-[#000000]">Ficha de ferramenta (Tools)</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="tol-vendor"
                  label="Fornecedor"
                  disabled={isFormReadOnly}
                  value={form.vendor}
                  onChange={(e) => setForm((f) => ({ ...f, vendor: e.target.value }))}
                />
                <Input
                  id="tol-url"
                  type="url"
                  label="Site oficial"
                  disabled={isFormReadOnly}
                  value={form.websiteUrl}
                  onChange={(e) => setForm((f) => ({ ...f, websiteUrl: e.target.value }))}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="tol-price"
                  label="Modelo de cobrança"
                  disabled={isFormReadOnly}
                  value={form.pricingModel}
                  onChange={(e) => setForm((f) => ({ ...f, pricingModel: e.target.value }))}
                />
                <Input
                  id="tol-date"
                  type="date"
                  label="Última verificação"
                  disabled={isFormReadOnly}
                  value={form.lastVerifiedAt}
                  onChange={(e) => setForm((f) => ({ ...f, lastVerifiedAt: e.target.value }))}
                />
              </div>
              <Input
                id="tol-tasks"
                label="Tarefas atendidas (separadas por vírgula)"
                disabled={isFormReadOnly}
                value={form.tasksText}
                onChange={(e) => setForm((f) => ({ ...f, tasksText: e.target.value }))}
              />
            </Card>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              disabled={
                isBusy || (Boolean(detail) && !transitionsByAction.get('SAVE_REVISION')?.allowed)
              }
            >
              {isBusy
                ? 'Salvando...'
                : detail
                  ? `Salvar revisão (base v${observedVersion})`
                  : 'Criar rascunho'}
            </Button>
            {detail && !transitionsByAction.get('SAVE_REVISION')?.allowed ? (
              <span className="text-xs text-[#595959]">
                {transitionsByAction.get('SAVE_REVISION')?.disabledReason}
              </span>
            ) : null}
          </div>
        </form>

        {/* Coluna lateral: Máquina de estados e histórico */}
        <aside className="space-y-6 lg:col-span-4">
          {detail ? (
            <>
              <Card className="space-y-4 p-5">
                <h2 className="text-base font-bold text-[#000000]">Fluxo editorial</h2>
                <div>
                  <label htmlFor="tr-comment" className="block text-xs font-bold text-[#595959]">
                    Comentário da transição (opcional)
                  </label>
                  <input
                    id="tr-comment"
                    type="text"
                    value={transitionComment}
                    onChange={(e) => setTransitionComment(e.target.value)}
                    placeholder="Ex.: Fontes conferidas"
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#D9D9D9] px-3 text-xs"
                  />
                </div>

                <div className="space-y-2.5">
                  <div>
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      disabled={isBusy || !transitionsByAction.get('SUBMIT_REVIEW')?.allowed}
                      onClick={handleSubmitForReview}
                    >
                      Enviar para revisão
                    </Button>
                    {!transitionsByAction.get('SUBMIT_REVIEW')?.allowed ? (
                      <p className="mt-1 text-xs text-[#595959]">
                        {transitionsByAction.get('SUBMIT_REVIEW')?.disabledReason}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      disabled={isBusy || !transitionsByAction.get('RETURN_TO_DRAFT')?.allowed}
                      onClick={handleReturnToDraft}
                    >
                      Devolver para rascunho
                    </Button>
                    {!transitionsByAction.get('RETURN_TO_DRAFT')?.allowed ? (
                      <p className="mt-1 text-xs text-[#595959]">
                        {transitionsByAction.get('RETURN_TO_DRAFT')?.disabledReason}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      disabled={isBusy || !transitionsByAction.get('PUBLISH')?.allowed}
                      onClick={handlePublish}
                    >
                      Publicar revisão v{detail.currentVersion}
                    </Button>
                    {!transitionsByAction.get('PUBLISH')?.allowed ? (
                      <p className="mt-1 text-xs text-[#595959]">
                        {transitionsByAction.get('PUBLISH')?.disabledReason}
                      </p>
                    ) : null}
                  </div>

                  {detail.publicStatus === 'ARCHIVED' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="w-full"
                      disabled={isBusy}
                      onClick={handleRestoreDraft}
                    >
                      Reabrir como rascunho
                    </Button>
                  ) : (
                    <div className="border-t border-[#D9D9D9] pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        disabled={isBusy}
                        onClick={() => setShowArchiveBox((v) => !v)}
                      >
                        Arquivar conteúdo
                      </Button>
                      {showArchiveBox ? (
                        <div className="mt-2 space-y-2 rounded-lg border border-[#D9D9D9] bg-[#F2F2F2] p-3">
                          <label
                            htmlFor="arch-reason"
                            className="block text-xs font-bold text-[#000000]"
                          >
                            Motivo do arquivamento (obrigatório)
                          </label>
                          <input
                            id="arch-reason"
                            type="text"
                            value={archiveReason}
                            onChange={(e) => setArchiveReason(e.target.value)}
                            placeholder="Ex.: Fonte retirada"
                            className="min-h-[38px] w-full rounded border border-[#D9D9D9] bg-[#FFFFFF] px-2.5 text-xs"
                          />
                          <Button
                            type="button"
                            variant="primary"
                            className="w-full"
                            disabled={isBusy || archiveReason.trim().length < 3}
                            onClick={handleArchive}
                          >
                            Confirmar arquivamento
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </Card>

              <Card className="space-y-3 p-5">
                <h2 className="text-base font-bold text-[#000000]">Histórico de transições</h2>
                <ul className="space-y-2.5 text-xs">
                  {detail.transitions.map((tr) => (
                    <li key={tr.id} className="border-l-2 border-[#000000] pl-3">
                      <p className="font-bold text-[#000000]">
                        {tr.action} · v{tr.revisionNumber} ({tr.toState})
                      </p>
                      <p className="text-[#595959]">
                        {tr.actorName} ·{' '}
                        {new Intl.DateTimeFormat('pt-BR', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                          timeZone: 'UTC',
                        }).format(new Date(tr.createdAt))}
                      </p>
                      {tr.comment ? <p className="mt-0.5 text-[#242424]">{tr.comment}</p> : null}
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          ) : (
            <Card className="p-5 text-sm text-[#595959]">
              Salve o rascunho inicial para habilitar a prévia privada, a validação por tipo e o
              histórico de transições.
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
