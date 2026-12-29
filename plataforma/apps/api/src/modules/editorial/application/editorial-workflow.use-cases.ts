import { ApiDomainError, type ApiFieldError } from '../../../common/api-error.js';
import {
  EDITORIAL_CONTENT_KINDS,
  EDITORIAL_PUBLIC_STATUSES,
  EDITORIAL_REVISION_STATES,
  type EditorialContentKind,
  type EditorialPublicStatus,
  type EditorialRevisionState,
} from '../domain/editorial-state-machine.js';
import {
  SLUG_PATTERN,
  type ArticleSourceInput,
  type ConceptEdgeInput,
  type EditorialRevisionPayload,
  type ExerciseOptionInput,
  type GuideExerciseInput,
  type GuideLessonInput,
} from '../domain/editorial-validation.js';
import {
  calculateReadingMinutes,
  countWordsInPlainText,
  createEmptyTiptapDocument,
  documentToMarkdown,
  extractPlainTextFromDocument,
  markdownToTiptapDocument,
  sanitizeEditorialUrl,
  validateAndSanitizeTiptapDocument,
  type TiptapDocument,
} from '../domain/tiptap-document.js';
import type {
  AdminContentDetail,
  AdminContentListItem,
  AdminContentPreview,
  ArchiveContentOutput,
  EditorialAdminRepository,
  EditorialEventProcessor,
  EditorialPendenciesReport,
  EditorialReferencesCatalog,
  ProcessEventsResult,
  PublishRevisionOutput,
} from './editorial-admin.port.js';

export interface EditorialActorContext {
  readonly id: string;
  readonly displayName: string;
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asTrimmedString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function asNullableString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function parseSources(raw: unknown, errors: ApiFieldError[]): ArticleSourceInput[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  if (!Array.isArray(raw)) {
    errors.push({ field: 'article.sources', message: 'Fontes devem ser enviadas como uma lista.' });
    return [];
  }

  const parsed: ArticleSourceInput[] = [];
  raw.forEach((item, index) => {
    const obj = asObject(item);
    const label = asTrimmedString(obj.label);
    const urlRaw = asTrimmedString(obj.url);
    const accessedAt = asNullableString(obj.accessedAt);

    if (urlRaw.length > 0) {
      const safe = sanitizeEditorialUrl(urlRaw, { allowRelative: false });
      if (!safe) {
        errors.push({
          field: `article.sources[${index}].url`,
          message: 'URL de fonte inválida ou insegura. Use https:// ou http://.',
        });
        return;
      }
      parsed.push({ label, url: safe, accessedAt });
    } else if (label.length > 0 || accessedAt) {
      parsed.push({ label, url: '', accessedAt });
    }
  });

  return parsed;
}

function parseLessons(raw: unknown, errors: ApiFieldError[]): GuideLessonInput[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  if (!Array.isArray(raw)) {
    errors.push({ field: 'guide.lessons', message: 'Aulas devem ser enviadas como lista.' });
    return [];
  }

  const validKinds = new Set(['CONCEPT_LINK', 'WORKED_EXAMPLE', 'EXPLANATION', 'CHECKLIST']);
  const lessons: GuideLessonInput[] = [];

  raw.forEach((item, idx) => {
    const obj = asObject(item);
    const position = Number.isInteger(Number(obj.position)) ? Number(obj.position) : idx + 1;
    const rawKind = asTrimmedString(obj.kind, 'EXPLANATION');
    const kind = (validKinds.has(rawKind) ? rawKind : 'EXPLANATION') as GuideLessonInput['kind'];
    const title = asTrimmedString(obj.title);
    const destinationContentId = asNullableString(obj.destinationContentId);

    let bodyMarkdown = asTrimmedString(obj.bodyMarkdown);
    let doc: TiptapDocument | null = null;
    if (obj.document !== undefined && obj.document !== null) {
      const docResult = validateAndSanitizeTiptapDocument(
        obj.document,
        `guide.lessons[${idx}].document`,
      );
      if (!docResult.ok) {
        for (const issue of docResult.issues) {
          errors.push({ field: issue.field, message: issue.message });
        }
      } else {
        doc = docResult.document;
        if (!bodyMarkdown) {
          bodyMarkdown = documentToMarkdown(docResult.document);
        }
      }
    }

    lessons.push({
      id: asNullableString(obj.id) ?? undefined,
      position,
      kind,
      title,
      bodyMarkdown,
      document: doc,
      destinationContentId,
    });
  });

  return lessons;
}

function parseGuideExercises(raw: unknown, errors: ApiFieldError[]): GuideExerciseInput[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  if (!Array.isArray(raw)) {
    errors.push({
      field: 'guide.exercises',
      message: 'Exercícios vinculados devem ser enviados como lista.',
    });
    return [];
  }

  return raw.map((item, idx) => {
    const obj = asObject(item);
    return {
      position: Number.isInteger(Number(obj.position)) ? Number(obj.position) : idx + 1,
      exerciseContentId: asTrimmedString(obj.exerciseContentId),
    };
  });
}

function parseExerciseOptions(raw: unknown, errors: ApiFieldError[]): ExerciseOptionInput[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  if (!Array.isArray(raw)) {
    errors.push({
      field: 'exercise.options',
      message: 'Alternativas devem ser enviadas como lista.',
    });
    return [];
  }

  return raw.map((item, idx) => {
    const obj = asObject(item);
    return {
      id: asTrimmedString(obj.id, `opt_${idx + 1}`),
      label: asTrimmedString(obj.label),
    };
  });
}

function parseConceptEdges(raw: unknown, errors: ApiFieldError[]): ConceptEdgeInput[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  if (!Array.isArray(raw)) {
    errors.push({ field: 'concept.edges', message: 'Relações do conceito devem ser uma lista.' });
    return [];
  }

  const allowedKinds = new Set(['PREREQUISITE', 'RELATED', 'PART_OF', 'APPLIED_IN']);
  return raw
    .map((item) => {
      const obj = asObject(item);
      const kindRaw = asTrimmedString(obj.kind, 'RELATED');
      return {
        toConceptId: asTrimmedString(obj.toConceptId),
        kind: (allowedKinds.has(kindRaw) ? kindRaw : 'RELATED') as ConceptEdgeInput['kind'],
        label: asNullableString(obj.label),
      };
    })
    .filter((edge) => edge.toConceptId.length > 0);
}

function parseAndSanitizePayload(input: {
  kind: EditorialContentKind;
  raw: Record<string, unknown>;
  fallbackAuthorName: string;
  basePayload?: EditorialRevisionPayload;
}): {
  payload: EditorialRevisionPayload;
  document: TiptapDocument;
  wordCount: number;
  readingMinutes: number;
} {
  const { kind, raw, fallbackAuthorName, basePayload } = input;
  const errors: ApiFieldError[] = [];

  const title = raw.title !== undefined ? asTrimmedString(raw.title) : (basePayload?.title ?? '');
  if (title.length < 2 || title.length > 160) {
    errors.push({
      field: 'title',
      message: 'Informe um título entre 2 e 160 caracteres.',
    });
  }

  const slug =
    raw.slug !== undefined ? asTrimmedString(raw.slug).toLowerCase() : (basePayload?.slug ?? '');
  if (slug.length < 2 || slug.length > 96 || !SLUG_PATTERN.test(slug)) {
    errors.push({
      field: 'slug',
      message: 'Informe um slug válido usando apenas letras minúsculas, números e hífens.',
    });
  }

  let topicSlug = basePayload?.topicSlug ?? null;
  if (raw.topic !== undefined) {
    if (raw.topic === null || raw.topic === '') {
      topicSlug = null;
    } else if (typeof raw.topic === 'string') {
      const normalized = raw.topic.trim().toLowerCase();
      if (normalized.length > 64 || !SLUG_PATTERN.test(normalized)) {
        errors.push({
          field: 'topic',
          message: 'Tema deve usar apenas letras minúsculas, números e hífens.',
        });
      } else {
        topicSlug = normalized;
      }
    } else {
      errors.push({ field: 'topic', message: 'Tema deve ser um slug válido.' });
    }
  }

  let summary = basePayload?.summary ?? null;
  if (raw.summary !== undefined) {
    if (raw.summary === null) {
      summary = null;
    } else if (typeof raw.summary === 'string') {
      const trimmed = raw.summary.trim();
      if (trimmed.length > 600) {
        errors.push({ field: 'summary', message: 'Resumo deve ter no máximo 600 caracteres.' });
      } else {
        summary = trimmed.length > 0 ? trimmed : null;
      }
    } else {
      errors.push({ field: 'summary', message: 'Resumo deve ser um texto.' });
    }
  }

  // Documento estruturado Tiptap validado no servidor
  let document: TiptapDocument = basePayload?.document ?? createEmptyTiptapDocument();
  let wordCount = countWordsInPlainText(extractPlainTextFromDocument(document));
  let readingMinutes = calculateReadingMinutes(wordCount);

  if (raw.document !== undefined && raw.document !== null) {
    const validatedDoc = validateAndSanitizeTiptapDocument(raw.document, 'document');
    if (!validatedDoc.ok) {
      for (const issue of validatedDoc.issues) {
        errors.push({ field: issue.field, message: issue.message });
      }
    } else {
      document = validatedDoc.document;
      wordCount = validatedDoc.wordCount;
      readingMinutes = validatedDoc.readingMinutes;
    }
  } else if (typeof raw.bodyMarkdown === 'string') {
    document = markdownToTiptapDocument(raw.bodyMarkdown);
    wordCount = countWordsInPlainText(extractPlainTextFromDocument(document));
    readingMinutes = calculateReadingMinutes(wordCount);
  }

  let payload: EditorialRevisionPayload = {
    title,
    slug,
    topicSlug,
    summary,
    document,
  };

  if (kind === 'ARTICLE') {
    const rawArticle = asObject(raw.article);
    const prev = basePayload?.article;
    const sources =
      rawArticle.sources !== undefined
        ? parseSources(rawArticle.sources, errors)
        : [...(prev?.sources ?? [])];
    const authorName =
      rawArticle.authorName !== undefined
        ? asTrimmedString(rawArticle.authorName, fallbackAuthorName)
        : (prev?.authorName ?? fallbackAuthorName);
    const sourceDate =
      rawArticle.sourceDate !== undefined
        ? asNullableString(rawArticle.sourceDate)
        : (prev?.sourceDate ?? null);
    const relatedConceptId =
      rawArticle.relatedConceptId !== undefined
        ? asNullableString(rawArticle.relatedConceptId)
        : (prev?.relatedConceptId ?? null);
    const relatedGuideId =
      rawArticle.relatedGuideId !== undefined
        ? asNullableString(rawArticle.relatedGuideId)
        : (prev?.relatedGuideId ?? null);
    const rawArticleType = asNullableString(rawArticle.articleType)?.toLowerCase();
    const articleType =
      rawArticleType === 'news' ||
      rawArticleType === 'analysis' ||
      rawArticleType === 'editorial_guide'
        ? rawArticleType
        : (prev?.articleType ?? null);
    const rawImageUrl =
      rawArticle.imageUrl !== undefined
        ? asNullableString(rawArticle.imageUrl)
        : (prev?.imageUrl ?? null);
    const imageUrl =
      rawImageUrl && rawImageUrl.startsWith('https://')
        ? sanitizeEditorialUrl(rawImageUrl, { allowRelative: false })
        : null;
    const imageAlt =
      rawArticle.imageAlt !== undefined
        ? asNullableString(rawArticle.imageAlt)
        : (prev?.imageAlt ?? null);
    const imageAuthorized =
      rawArticle.imageAuthorized !== undefined
        ? asBoolean(rawArticle.imageAuthorized, false)
        : (prev?.imageAuthorized ?? false);

    payload = {
      ...payload,
      article: {
        sources,
        authorName,
        sourceDate,
        relatedConceptId,
        relatedGuideId,
        articleType,
        imageUrl,
        imageAlt,
        imageAuthorized: Boolean(imageUrl && imageAuthorized),
      },
    };
  } else if (kind === 'CONCEPT') {
    const rawConcept = asObject(raw.concept);
    const prev = basePayload?.concept;
    const exampleMarkdown =
      rawConcept.exampleMarkdown !== undefined
        ? asTrimmedString(rawConcept.exampleMarkdown)
        : documentToMarkdown(document) || (prev?.exampleMarkdown ?? '');
    payload = {
      ...payload,
      concept: {
        definitionBeginner:
          rawConcept.definitionBeginner !== undefined
            ? asTrimmedString(rawConcept.definitionBeginner)
            : (prev?.definitionBeginner ?? ''),
        definitionPro:
          rawConcept.definitionPro !== undefined
            ? asTrimmedString(rawConcept.definitionPro)
            : (prev?.definitionPro ?? ''),
        definitionDev:
          rawConcept.definitionDev !== undefined
            ? asTrimmedString(rawConcept.definitionDev)
            : (prev?.definitionDev ?? ''),
        exampleMarkdown,
        nextGuideId:
          rawConcept.nextGuideId !== undefined
            ? asNullableString(rawConcept.nextGuideId)
            : (prev?.nextGuideId ?? null),
        edges:
          rawConcept.edges !== undefined
            ? parseConceptEdges(rawConcept.edges, errors)
            : [...(prev?.edges ?? [])],
      },
    };
  } else if (kind === 'GUIDE') {
    const rawGuide = asObject(raw.guide);
    const prev = basePayload?.guide;
    const estimatedMinutesRaw =
      rawGuide.estimatedMinutes !== undefined
        ? Number(rawGuide.estimatedMinutes)
        : (prev?.estimatedMinutes ?? 15);
    payload = {
      ...payload,
      guide: {
        objective:
          rawGuide.objective !== undefined
            ? asTrimmedString(rawGuide.objective)
            : (prev?.objective ?? ''),
        level:
          rawGuide.level !== undefined
            ? asTrimmedString(rawGuide.level, 'iniciante')
            : (prev?.level ?? 'iniciante'),
        deliverable:
          rawGuide.deliverable !== undefined
            ? asTrimmedString(rawGuide.deliverable)
            : (prev?.deliverable ?? ''),
        estimatedMinutes: Number.isFinite(estimatedMinutesRaw)
          ? Math.max(1, Math.round(estimatedMinutesRaw))
          : 15,
        lessons:
          rawGuide.lessons !== undefined
            ? parseLessons(rawGuide.lessons, errors)
            : [...(prev?.lessons ?? [])],
        exercises:
          rawGuide.exercises !== undefined
            ? parseGuideExercises(rawGuide.exercises, errors)
            : [...(prev?.exercises ?? [])],
      },
    };
  } else if (kind === 'EXERCISE') {
    const rawEx = asObject(raw.exercise);
    const prev = basePayload?.exercise;
    const promptMarkdown =
      rawEx.promptMarkdown !== undefined
        ? asTrimmedString(rawEx.promptMarkdown)
        : documentToMarkdown(document) || (prev?.promptMarkdown ?? '');
    payload = {
      ...payload,
      exercise: {
        promptMarkdown,
        sourceExcerpt:
          rawEx.sourceExcerpt !== undefined
            ? asNullableString(rawEx.sourceExcerpt)
            : (prev?.sourceExcerpt ?? null),
        options:
          rawEx.options !== undefined
            ? parseExerciseOptions(rawEx.options, errors)
            : [...(prev?.options ?? [])],
        correctOptionId:
          rawEx.correctOptionId !== undefined
            ? asTrimmedString(rawEx.correctOptionId)
            : (prev?.correctOptionId ?? ''),
        hintText:
          rawEx.hintText !== undefined
            ? asNullableString(rawEx.hintText)
            : (prev?.hintText ?? null),
        explanationMarkdown:
          rawEx.explanationMarkdown !== undefined
            ? asTrimmedString(rawEx.explanationMarkdown)
            : (prev?.explanationMarkdown ?? ''),
        difficulty:
          rawEx.difficulty !== undefined
            ? asTrimmedString(rawEx.difficulty, 'basico')
            : (prev?.difficulty ?? 'basico'),
      },
    };
  } else if (kind === 'TOOL') {
    const rawTool = asObject(raw.tool);
    const prev = basePayload?.tool;
    const websiteUrlRaw =
      rawTool.websiteUrl !== undefined
        ? asTrimmedString(rawTool.websiteUrl)
        : (prev?.websiteUrl ?? '');
    let websiteUrl = websiteUrlRaw;
    if (websiteUrlRaw.length > 0) {
      const safeUrl = sanitizeEditorialUrl(websiteUrlRaw, { allowRelative: false });
      if (!safeUrl) {
        errors.push({
          field: 'tool.websiteUrl',
          message: 'URL oficial da ferramenta inválida ou insegura.',
        });
      } else {
        websiteUrl = safeUrl;
      }
    }

    const tasks =
      rawTool.tasks !== undefined
        ? Array.isArray(rawTool.tasks)
          ? rawTool.tasks
              .filter((t): t is string => typeof t === 'string')
              .map((t) => t.trim())
              .filter((t) => t.length > 0)
          : (errors.push({
              field: 'tool.tasks',
              message: 'Tarefas devem ser enviadas como lista de textos.',
            }),
            [])
        : [...(prev?.tasks ?? [])];

    payload = {
      ...payload,
      tool: {
        vendor:
          rawTool.vendor !== undefined ? asTrimmedString(rawTool.vendor) : (prev?.vendor ?? ''),
        websiteUrl,
        pricingModel:
          rawTool.pricingModel !== undefined
            ? asTrimmedString(rawTool.pricingModel)
            : (prev?.pricingModel ?? ''),
        supportsPortuguese:
          rawTool.supportsPortuguese !== undefined
            ? asBoolean(rawTool.supportsPortuguese, true)
            : (prev?.supportsPortuguese ?? true),
        availableInBrazil:
          rawTool.availableInBrazil !== undefined
            ? asBoolean(rawTool.availableInBrazil, true)
            : (prev?.availableInBrazil ?? true),
        openSource:
          rawTool.openSource !== undefined
            ? asBoolean(rawTool.openSource, false)
            : (prev?.openSource ?? false),
        localExecution:
          rawTool.localExecution !== undefined
            ? asBoolean(rawTool.localExecution, false)
            : (prev?.localExecution ?? false),
        hasApi:
          rawTool.hasApi !== undefined ? asBoolean(rawTool.hasApi, false) : (prev?.hasApi ?? false),
        tasks,
        limitsSummary:
          rawTool.limitsSummary !== undefined
            ? asTrimmedString(rawTool.limitsSummary)
            : (prev?.limitsSummary ?? ''),
        lastVerifiedAt:
          rawTool.lastVerifiedAt !== undefined
            ? asNullableString(rawTool.lastVerifiedAt)
            : (prev?.lastVerifiedAt ?? null),
      },
    };
  }

  if (errors.length > 0) {
    throw new ApiDomainError({
      code: 'INVALID_INPUT',
      message: 'Dados editoriais inválidos ou inseguros.',
      statusCode: 400,
      details: errors,
    });
  }

  return { payload, document, wordCount, readingMinutes };
}

export class EditorialWorkflowUseCases {
  constructor(
    private readonly repository: EditorialAdminRepository,
    private readonly eventProcessor: EditorialEventProcessor,
    private readonly onContentArchived?: (
      contentId: string,
      actorId: string,
      reason: string,
    ) => Promise<void>,
  ) {}

  async listContents(rawQuery: Record<string, unknown>): Promise<AdminContentListItem[]> {
    const kindRaw = asNullableString(rawQuery.kind)?.toUpperCase();
    const kind =
      kindRaw && (EDITORIAL_CONTENT_KINDS as readonly string[]).includes(kindRaw)
        ? (kindRaw as EditorialContentKind)
        : null;
    if (kindRaw && !kind) {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'Tipo de conteúdo inválido.',
        statusCode: 400,
        details: [{ field: 'kind', message: 'Use ARTICLE, CONCEPT, GUIDE, EXERCISE ou TOOL.' }],
      });
    }

    const statusRaw = asNullableString(rawQuery.status)?.toUpperCase();
    const status =
      statusRaw && (EDITORIAL_PUBLIC_STATUSES as readonly string[]).includes(statusRaw)
        ? (statusRaw as EditorialPublicStatus)
        : null;
    if (statusRaw && !status) {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'Status público inválido.',
        statusCode: 400,
        details: [{ field: 'status', message: 'Use DRAFT, PUBLISHED ou ARCHIVED.' }],
      });
    }

    const workingStateRaw = asNullableString(rawQuery.workingState)?.toUpperCase();
    const workingState =
      workingStateRaw && (EDITORIAL_REVISION_STATES as readonly string[]).includes(workingStateRaw)
        ? (workingStateRaw as EditorialRevisionState)
        : null;
    if (workingStateRaw && !workingState) {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'Estado da revisão de trabalho inválido.',
        statusCode: 400,
        details: [
          { field: 'workingState', message: 'Use DRAFT, IN_REVIEW, PUBLISHED ou ARCHIVED.' },
        ],
      });
    }

    const dateFromStr = asNullableString(rawQuery.dateFrom);
    const dateToStr = asNullableString(rawQuery.dateTo);
    const dateFrom = dateFromStr ? new Date(dateFromStr) : null;
    const dateTo = dateToStr ? new Date(dateToStr) : null;
    if (
      (dateFrom && Number.isNaN(dateFrom.getTime())) ||
      (dateTo && Number.isNaN(dateTo.getTime()))
    ) {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'Intervalo de datas inválido.',
        statusCode: 400,
      });
    }

    return this.repository.listContents({
      kind,
      authorId: asNullableString(rawQuery.authorId),
      status,
      workingState,
      topic: asNullableString(rawQuery.topic)?.toLowerCase() ?? null,
      dateFrom,
      dateTo,
      q: asNullableString(rawQuery.q),
    });
  }

  async getContentDetail(contentId: string): Promise<AdminContentDetail> {
    const detail = await this.repository.getContentDetail(contentId);
    if (!detail) {
      throw new ApiDomainError({
        code: 'CONTENT_NOT_FOUND',
        message: 'Conteúdo editorial não encontrado.',
        statusCode: 404,
      });
    }
    return detail;
  }

  async getContentPreview(
    contentId: string,
    revisionId?: string | null,
  ): Promise<AdminContentPreview> {
    const preview = await this.repository.getRevisionForPreview(contentId, revisionId);
    if (!preview) {
      throw new ApiDomainError({
        code: 'CONTENT_NOT_FOUND',
        message: 'Conteúdo ou revisão para prévia privada não encontrada.',
        statusCode: 404,
      });
    }
    return preview;
  }

  async createContent(
    rawBody: Record<string, unknown>,
    actor: EditorialActorContext,
  ): Promise<AdminContentDetail> {
    const kindRaw = asTrimmedString(rawBody.kind).toUpperCase();
    if (!(EDITORIAL_CONTENT_KINDS as readonly string[]).includes(kindRaw)) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Tipo de conteúdo inválido.',
        statusCode: 400,
        details: [
          {
            field: 'kind',
            message: 'Escolha ARTICLE, CONCEPT, GUIDE, EXERCISE ou TOOL.',
          },
        ],
      });
    }
    const kind = kindRaw as EditorialContentKind;

    const { payload, document, wordCount, readingMinutes } = parseAndSanitizePayload({
      kind,
      raw: rawBody,
      fallbackAuthorName: actor.displayName,
    });

    return this.repository.createContent({
      kind,
      title: payload.title,
      slug: payload.slug,
      topicSlug: payload.topicSlug,
      summary: payload.summary,
      document,
      wordCount,
      readingMinutes,
      payload,
      actorId: actor.id,
      actorName: actor.displayName,
    });
  }

  async saveNewRevision(
    contentId: string,
    rawBody: Record<string, unknown>,
    actor: EditorialActorContext,
  ): Promise<AdminContentDetail> {
    const baseVersion = Number(rawBody.baseVersion);
    if (!Number.isInteger(baseVersion) || baseVersion < 1) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe baseVersion como um número inteiro positivo observado antes de salvar.',
        statusCode: 400,
        details: [{ field: 'baseVersion', message: 'Número de versão observado é obrigatório.' }],
      });
    }

    const existing = await this.repository.getContentDetail(contentId);
    if (!existing) {
      throw new ApiDomainError({
        code: 'CONTENT_NOT_FOUND',
        message: 'Conteúdo editorial não encontrado.',
        statusCode: 404,
      });
    }

    const changes = asObject(rawBody.changes ?? rawBody);
    const { payload, document, wordCount, readingMinutes } = parseAndSanitizePayload({
      kind: existing.kind,
      raw: changes,
      fallbackAuthorName: actor.displayName,
      basePayload: existing.workingRevision.payload,
    });

    return this.repository.saveNewRevision({
      contentId,
      baseVersion,
      title: payload.title,
      slug: payload.slug,
      topicSlug: payload.topicSlug,
      summary: payload.summary,
      document,
      wordCount,
      readingMinutes,
      payload,
      actorId: actor.id,
      actorName: actor.displayName,
      comment: asNullableString(rawBody.comment),
    });
  }

  async submitRevision(
    contentId: string,
    rawBody: Record<string, unknown>,
    actor: EditorialActorContext,
  ): Promise<AdminContentDetail> {
    const revisionId = asTrimmedString(rawBody.revisionId);
    if (!revisionId) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe revisionId para enviar a revisão para análise.',
        statusCode: 400,
        details: [{ field: 'revisionId', message: 'Campo obrigatório.' }],
      });
    }

    return this.repository.submitRevision({
      contentId,
      revisionId,
      actorId: actor.id,
      actorName: actor.displayName,
      comment: asNullableString(rawBody.comment),
    });
  }

  async returnRevisionToDraft(
    contentId: string,
    rawBody: Record<string, unknown>,
    actor: EditorialActorContext,
  ): Promise<AdminContentDetail> {
    const revisionId = asTrimmedString(rawBody.revisionId);
    if (!revisionId) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe revisionId para devolver a revisão para rascunho.',
        statusCode: 400,
        details: [{ field: 'revisionId', message: 'Campo obrigatório.' }],
      });
    }

    return this.repository.returnRevisionToDraft({
      contentId,
      revisionId,
      actorId: actor.id,
      actorName: actor.displayName,
      comment: asNullableString(rawBody.comment),
    });
  }

  async publishRevision(
    contentId: string,
    rawBody: Record<string, unknown>,
    actor: EditorialActorContext,
  ): Promise<PublishRevisionOutput> {
    const revisionId = asTrimmedString(rawBody.revisionId);
    const version = Number(rawBody.version);
    const errors: ApiFieldError[] = [];

    if (!revisionId) {
      errors.push({ field: 'revisionId', message: 'Informe o identificador da revisão.' });
    }
    if (!Number.isInteger(version) || version < 1) {
      errors.push({
        field: 'version',
        message: 'Informe o número de versão esperado antes de publicar.',
      });
    }

    if (errors.length > 0) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Dados inválidos para publicação.',
        statusCode: 400,
        details: errors,
      });
    }

    const published = await this.repository.publishRevision({
      contentId,
      revisionId,
      version,
      actorId: actor.id,
      actorName: actor.displayName,
      comment: asNullableString(rawBody.comment),
    });

    // Notificação assíncrona best-effort; se a fila cair, o evento durável permanece em PostgreSQL.
    await this.eventProcessor
      .enqueueAfterCommit(published.eventId, contentId, revisionId)
      .catch(() => {});

    return published;
  }

  async archiveContent(
    contentId: string,
    rawBody: Record<string, unknown>,
    actor: EditorialActorContext,
  ): Promise<ArchiveContentOutput> {
    const reason = asTrimmedString(rawBody.reason);
    if (reason.length < 3 || reason.length > 400) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe o motivo do arquivamento (entre 3 e 400 caracteres).',
        statusCode: 400,
        details: [
          { field: 'reason', message: 'Motivo de arquivamento é obrigatório (mín. 3 caracteres).' },
        ],
      });
    }

    const rawVersion = rawBody.version;
    let version: number | null = null;
    if (rawVersion !== undefined && rawVersion !== null) {
      const parsed = Number(rawVersion);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new ApiDomainError({
          code: 'INVALID_INPUT',
          message: 'Versão informada para arquivamento é inválida.',
          statusCode: 400,
          details: [{ field: 'version', message: 'Use um número inteiro positivo.' }],
        });
      }
      version = parsed;
    }

    const archived = await this.repository.archiveContent({
      contentId,
      reason,
      version,
      actorId: actor.id,
      actorName: actor.displayName,
    });

    if (this.onContentArchived) {
      await this.onContentArchived(contentId, actor.id, reason).catch(() => {});
    }

    await this.eventProcessor.enqueueAfterCommit(archived.eventId, contentId, null).catch(() => {});

    return archived;
  }

  async restoreArchivedToDraft(
    contentId: string,
    rawBody: Record<string, unknown>,
    actor: EditorialActorContext,
  ): Promise<AdminContentDetail> {
    return this.repository.restoreArchivedToDraft({
      contentId,
      actorId: actor.id,
      actorName: actor.displayName,
      comment: asNullableString(rawBody.comment),
    });
  }

  async listPendencies(): Promise<EditorialPendenciesReport> {
    return this.repository.listPendencies();
  }

  async listReferences(): Promise<EditorialReferencesCatalog> {
    return this.repository.listReferences();
  }

  async processPendingEvents(options?: {
    eventId?: string;
    includeFailed?: boolean;
    limit?: number;
  }): Promise<ProcessEventsResult> {
    return this.eventProcessor.processPendingEvents(options);
  }
}
