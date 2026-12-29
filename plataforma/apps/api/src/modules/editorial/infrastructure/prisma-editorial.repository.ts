import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  ConceptEdgeKind,
  ContentKind,
  ContentOrigin,
  ContentStatus,
  EditorialEventStatus,
  EditorialEventType,
  EditorialRevisionState,
  LessonKind,
  type Prisma,
  type PrismaClient,
} from '@prisma/client';
import { ApiDomainError } from '../../../common/api-error.js';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  AdminContentDetail,
  AdminContentListItem,
  AdminContentListQuery,
  AdminContentPreview,
  ArchiveContentInput,
  ArchiveContentOutput,
  CreateAdminContentInput,
  EditorialAdminRepository,
  EditorialEventRecord,
  EditorialPendenciesReport,
  EditorialReferencesCatalog,
  EditorialRevisionFull,
  EditorialRevisionSummary,
  PublishRevisionInput,
  PublishRevisionOutput,
  RestoreDraftInput,
  ReturnToDraftInput,
  SaveContentRevisionInput,
  SubmitRevisionInput,
} from '../application/editorial-admin.port.js';
import {
  computeAvailableTransitions,
  evaluateEditorialTransition,
  type EditorialContentKind,
  type EditorialPublicStatus,
  type EditorialRevisionState as DomainRevisionState,
} from '../domain/editorial-state-machine.js';
import {
  computeRevisionDiff,
  validateForEditorialSubmission,
  validateLessonDestinationRetention,
  type ArticleSourceInput,
  type ComparableRevisionSnapshot,
  type EditorialFieldIssue,
  type EditorialRevisionPayload,
  type ExerciseOptionInput,
  type GuideLessonInput,
} from '../domain/editorial-validation.js';
import {
  countWordsInPlainText,
  createEmptyTiptapDocument,
  documentToMarkdown,
  extractPlainTextFromDocument,
  markdownToTiptapDocument,
  validateAndSanitizeTiptapDocument,
  type TiptapDocument,
} from '../domain/tiptap-document.js';

const KIND_PREFIX: Record<EditorialContentKind, string> = {
  ARTICLE: 'art',
  CONCEPT: 'con',
  GUIDE: 'gui',
  EXERCISE: 'exe',
  TOOL: 'tol',
};

function shortId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

const REVISION_FULL_INCLUDE = {
  author: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, name: true } },
  articleDetail: true,
  conceptDetail: true,
  guideDetail: {
    include: {
      lessons: { orderBy: { position: 'asc' as const } },
      exercises: { orderBy: { position: 'asc' as const } },
    },
  },
  exerciseDetail: {
    include: {
      answerKey: true,
    },
  },
  toolDetail: true,
} satisfies Prisma.ContentRevisionInclude;

type RevisionWithDetails = Prisma.ContentRevisionGetPayload<{
  include: typeof REVISION_FULL_INCLUDE;
}>;

type ContentWithRelations = Prisma.ContentGetPayload<{
  include: {
    topic: { select: { slug: true } };
    publishedRevision: { include: typeof REVISION_FULL_INCLUDE };
    draftRevision: { include: typeof REVISION_FULL_INCLUDE };
    outgoingEdges: true;
    transitions: { orderBy: { createdAt: 'desc' } };
  };
}>;

function resolveRevisionDocument(rev: RevisionWithDetails): TiptapDocument {
  if (rev.documentJson) {
    const parsed = validateAndSanitizeTiptapDocument(rev.documentJson);
    if (parsed.ok) {
      return parsed.document;
    }
  }
  if (rev.articleDetail?.bodyMarkdown) {
    return markdownToTiptapDocument(rev.articleDetail.bodyMarkdown);
  }
  if (rev.conceptDetail?.exampleMarkdown) {
    return markdownToTiptapDocument(rev.conceptDetail.exampleMarkdown);
  }
  if (rev.exerciseDetail?.promptMarkdown) {
    return markdownToTiptapDocument(rev.exerciseDetail.promptMarkdown);
  }
  if (rev.guideDetail?.objective) {
    return markdownToTiptapDocument(rev.guideDetail.objective);
  }
  if (rev.summary) {
    return markdownToTiptapDocument(rev.summary);
  }
  return createEmptyTiptapDocument();
}

function parseStoredSources(raw: unknown): ArticleSourceInput[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter((entry): entry is Record<string, unknown> =>
      Boolean(entry && typeof entry === 'object'),
    )
    .map((entry) => ({
      label: typeof entry.label === 'string' ? entry.label : '',
      url: typeof entry.url === 'string' ? entry.url : '',
      accessedAt: typeof entry.accessedAt === 'string' ? entry.accessedAt : null,
    }));
}

function parseStoredOptions(raw: unknown): ExerciseOptionInput[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter((entry): entry is Record<string, unknown> =>
      Boolean(entry && typeof entry === 'object'),
    )
    .map((entry, idx) => ({
      id: typeof entry.id === 'string' ? entry.id : `opt_${idx + 1}`,
      label: typeof entry.label === 'string' ? entry.label : '',
    }));
}

function parseStoredTasks(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((item): item is string => typeof item === 'string');
}

function parseStoredLimitsSummary(raw: unknown): string {
  if (typeof raw === 'string') {
    return raw;
  }
  if (raw && typeof raw === 'object' && 'summary' in raw && typeof raw.summary === 'string') {
    return raw.summary;
  }
  return '';
}

function mapRevisionSummary(rev: {
  id: string;
  number: number;
  editorialState: EditorialRevisionState;
  title: string;
  summary: string | null;
  authorId: string | null;
  author?: { id: string; name: string } | null;
  reviewedById: string | null;
  reviewedBy?: { id: string; name: string } | null;
  reviewedAt: Date | null;
  wordCount: number;
  createdAt: Date;
  articleDetail?: { authorName: string } | null;
}): EditorialRevisionSummary {
  return {
    id: rev.id,
    number: rev.number,
    editorialState: rev.editorialState as DomainRevisionState,
    title: rev.title,
    summary: rev.summary,
    authorId: rev.authorId,
    authorName: rev.author?.name ?? rev.articleDetail?.authorName ?? null,
    reviewedById: rev.reviewedById,
    reviewedByName: rev.reviewedBy?.name ?? null,
    reviewedAt: rev.reviewedAt ? rev.reviewedAt.toISOString() : null,
    wordCount: rev.wordCount,
    createdAt: rev.createdAt.toISOString(),
  };
}

function mapRevisionFull(
  content: {
    kind: ContentKind;
    slug: string;
    topic: { slug: string } | null;
    outgoingEdges?: Array<{
      toId: string;
      kind: ConceptEdgeKind;
      label: string | null;
    }>;
  },
  rev: RevisionWithDetails,
): EditorialRevisionFull {
  const document = resolveRevisionDocument(rev);
  const wordCount =
    rev.wordCount > 0
      ? rev.wordCount
      : countWordsInPlainText(extractPlainTextFromDocument(document));

  const basePayload: EditorialRevisionPayload = {
    title: rev.title,
    slug: content.slug,
    topicSlug: content.topic?.slug ?? null,
    summary: rev.summary,
    document,
    ...(content.kind === ContentKind.ARTICLE
      ? {
          article: {
            sources: parseStoredSources(rev.articleDetail?.sourcesJson),
            authorName: rev.articleDetail?.authorName ?? rev.author?.name ?? 'Equipe Orbyze',
            sourceDate: rev.articleDetail?.sourceDate
              ? rev.articleDetail.sourceDate.toISOString()
              : rev.articleDetail?.reviewedAt
                ? rev.articleDetail.reviewedAt.toISOString()
                : null,
            relatedConceptId: rev.articleDetail?.relatedConceptId ?? null,
            relatedGuideId: rev.articleDetail?.relatedGuideId ?? null,
          },
        }
      : {}),
    ...(content.kind === ContentKind.CONCEPT
      ? {
          concept: {
            definitionBeginner: rev.conceptDetail?.definitionBeginner ?? '',
            definitionPro: rev.conceptDetail?.definitionPro ?? '',
            definitionDev: rev.conceptDetail?.definitionDev ?? '',
            exampleMarkdown: rev.conceptDetail?.exampleMarkdown ?? '',
            nextGuideId: rev.conceptDetail?.nextGuideId ?? null,
            edges: (content.outgoingEdges ?? []).map((edge) => ({
              toConceptId: edge.toId,
              kind: edge.kind,
              label: edge.label,
            })),
          },
        }
      : {}),
    ...(content.kind === ContentKind.GUIDE
      ? {
          guide: {
            objective: rev.guideDetail?.objective ?? '',
            level: rev.guideDetail?.level ?? 'iniciante',
            deliverable: rev.guideDetail?.deliverable ?? '',
            estimatedMinutes: rev.guideDetail?.estimatedMinutes ?? 15,
            lessons: (rev.guideDetail?.lessons ?? []).map((lesson) => ({
              id: lesson.id,
              position: lesson.position,
              kind: lesson.kind,
              title: lesson.title,
              bodyMarkdown: lesson.bodyMarkdown,
              destinationContentId: lesson.destinationContentId,
            })),
            exercises: (rev.guideDetail?.exercises ?? []).map((ex) => ({
              position: ex.position,
              exerciseContentId: ex.exerciseContentId,
            })),
          },
        }
      : {}),
    ...(content.kind === ContentKind.EXERCISE
      ? {
          exercise: {
            promptMarkdown: rev.exerciseDetail?.promptMarkdown ?? '',
            sourceExcerpt: rev.exerciseDetail?.sourceExcerpt ?? null,
            options: parseStoredOptions(rev.exerciseDetail?.optionsJson),
            correctOptionId: rev.exerciseDetail?.answerKey?.correctOptionId ?? '',
            hintText: rev.exerciseDetail?.hintText ?? null,
            explanationMarkdown: rev.exerciseDetail?.answerKey?.explanationMarkdown ?? '',
            difficulty: rev.exerciseDetail?.difficulty ?? 'basico',
          },
        }
      : {}),
    ...(content.kind === ContentKind.TOOL
      ? {
          tool: {
            vendor: rev.toolDetail?.vendor ?? '',
            websiteUrl: rev.toolDetail?.websiteUrl ?? '',
            pricingModel: rev.toolDetail?.pricingModel ?? '',
            supportsPortuguese: rev.toolDetail?.supportsPortuguese ?? true,
            availableInBrazil: rev.toolDetail?.availableInBrazil ?? true,
            openSource: rev.toolDetail?.openSource ?? false,
            localExecution: rev.toolDetail?.localExecution ?? false,
            hasApi: rev.toolDetail?.hasApi ?? false,
            tasks: parseStoredTasks(rev.toolDetail?.tasksJson),
            limitsSummary: parseStoredLimitsSummary(rev.toolDetail?.limitsJson),
            lastVerifiedAt: rev.toolDetail?.lastVerifiedAt
              ? rev.toolDetail.lastVerifiedAt.toISOString()
              : null,
          },
        }
      : {}),
  };

  return {
    ...mapRevisionSummary({ ...rev, wordCount }),
    document,
    payload: basePayload,
  };
}

function toComparableSnapshot(rev: EditorialRevisionFull): ComparableRevisionSnapshot {
  const sourcesSummary = rev.payload.article
    ? rev.payload.article.sources.map((s) => `${s.label} (${s.url})`).join('; ')
    : undefined;

  let typeDetailsSummary: string | undefined;
  if (rev.payload.concept) {
    typeDetailsSummary = `Iniciante: ${rev.payload.concept.definitionBeginner} | Profissional: ${rev.payload.concept.definitionPro} | Dev: ${rev.payload.concept.definitionDev}`;
  } else if (rev.payload.guide) {
    typeDetailsSummary = `Objetivo: ${rev.payload.guide.objective} | Aulas: ${rev.payload.guide.lessons.length} | Exercícios: ${rev.payload.guide.exercises.length}`;
  } else if (rev.payload.exercise) {
    typeDetailsSummary = `Alternativas: ${rev.payload.exercise.options.length} | Gabarito: ${rev.payload.exercise.correctOptionId} | Pista: ${rev.payload.exercise.hintText ?? ''}`;
  } else if (rev.payload.tool) {
    typeDetailsSummary = `Fornecedor: ${rev.payload.tool.vendor} | Modelo: ${rev.payload.tool.pricingModel} | Site: ${rev.payload.tool.websiteUrl}`;
  }

  return {
    title: rev.title,
    slug: rev.payload.slug,
    topicSlug: rev.payload.topicSlug,
    summary: rev.summary,
    bodyText: extractPlainTextFromDocument(rev.document),
    sourcesSummary,
    typeDetailsSummary,
  };
}

async function resolveWorkingRevision(
  tx: Prisma.TransactionClient | PrismaClient,
  content: ContentWithRelations,
): Promise<RevisionWithDetails> {
  if (content.draftRevision) {
    return content.draftRevision;
  }
  if (content.publishedRevision) {
    return content.publishedRevision;
  }
  const latest = await tx.contentRevision.findFirst({
    where: { contentId: content.id },
    include: REVISION_FULL_INCLUDE,
    orderBy: { number: 'desc' },
  });
  if (!latest) {
    throw new ApiDomainError({
      code: 'REVISION_NOT_FOUND',
      message: 'Nenhuma revisão encontrada para este conteúdo.',
      statusCode: 404,
    });
  }
  return latest;
}

async function createTypeDetailRows(
  tx: Prisma.TransactionClient,
  input: {
    contentId: string;
    revisionId: string;
    kind: EditorialContentKind;
    payload: EditorialRevisionPayload;
    document: TiptapDocument;
    readingMinutes: number;
    actorName: string;
  },
): Promise<void> {
  const { contentId, revisionId, kind, payload, document, readingMinutes, actorName } = input;
  const bodyMarkdown = documentToMarkdown(document);

  switch (kind) {
    case 'ARTICLE': {
      const article = payload.article;
      await tx.articleRevision.create({
        data: {
          revisionId,
          bodyMarkdown,
          sourcesJson: (article?.sources ?? []) as unknown as Prisma.InputJsonValue,
          readingMinutes,
          authorName: article?.authorName || actorName,
          sourceDate:
            article?.sourceDate && Number.isFinite(Date.parse(article.sourceDate))
              ? new Date(article.sourceDate)
              : null,
          relatedConceptId: article?.relatedConceptId ?? null,
          relatedGuideId: article?.relatedGuideId ?? null,
          isFictional: false,
        },
      });
      break;
    }

    case 'CONCEPT': {
      const concept = payload.concept;
      await tx.conceptRevision.create({
        data: {
          revisionId,
          definitionBeginner: concept?.definitionBeginner ?? '',
          definitionPro: concept?.definitionPro ?? '',
          definitionDev: concept?.definitionDev ?? '',
          exampleMarkdown: bodyMarkdown || concept?.exampleMarkdown || '',
          nextGuideId: concept?.nextGuideId ?? null,
        },
      });

      if (concept?.edges) {
        await tx.conceptEdge.deleteMany({ where: { fromId: contentId } });
        const seen = new Set<string>();
        for (const edge of concept.edges) {
          if (edge.toConceptId === contentId) {
            continue;
          }
          const key = `${edge.toConceptId}:${edge.kind}`;
          if (seen.has(key)) {
            continue;
          }
          seen.add(key);
          await tx.conceptEdge.create({
            data: {
              id: shortId('edg'),
              fromId: contentId,
              toId: edge.toConceptId,
              kind: edge.kind as ConceptEdgeKind,
              label: edge.label ?? null,
            },
          });
        }
      }
      break;
    }

    case 'GUIDE': {
      const guide = payload.guide;
      await tx.guideRevision.create({
        data: {
          revisionId,
          objective: guide?.objective ?? '',
          level: guide?.level ?? 'iniciante',
          deliverable: guide?.deliverable ?? '',
          estimatedMinutes: guide?.estimatedMinutes ?? 15,
        },
      });

      const lessons = guide?.lessons ?? [];
      for (let i = 0; i < lessons.length; i += 1) {
        const lesson = lessons[i]!;
        await tx.lesson.create({
          data: {
            id: shortId('les'),
            guideRevisionId: revisionId,
            position: lesson.position > 0 ? lesson.position : i + 1,
            kind: lesson.kind as LessonKind,
            title: lesson.title,
            bodyMarkdown: lesson.bodyMarkdown,
            destinationContentId: lesson.destinationContentId ?? null,
          },
        });
      }

      const exercises = guide?.exercises ?? [];
      for (let i = 0; i < exercises.length; i += 1) {
        const ex = exercises[i]!;
        if (!ex.exerciseContentId) {
          continue;
        }
        const exContent = await tx.content.findUnique({
          where: { id: ex.exerciseContentId },
          select: { id: true, kind: true, publishedRevisionId: true, draftRevisionId: true },
        });
        if (!exContent || exContent.kind !== ContentKind.EXERCISE) {
          throw new ApiDomainError({
            code: 'INVALID_REFERENCE',
            message: `Exercício referenciado "${ex.exerciseContentId}" não existe.`,
            statusCode: 400,
            details: [
              {
                field: `guide.exercises[${i}].exerciseContentId`,
                message: 'Selecione um exercício cadastrado.',
              },
            ],
          });
        }
        const targetRevId = exContent.publishedRevisionId ?? exContent.draftRevisionId;
        if (!targetRevId) {
          throw new ApiDomainError({
            code: 'INVALID_REFERENCE',
            message: `Exercício "${ex.exerciseContentId}" não possui revisão vinculável.`,
            statusCode: 400,
          });
        }
        await tx.guideExercise.create({
          data: {
            id: shortId('gex'),
            guideRevisionId: revisionId,
            exerciseContentId: exContent.id,
            exerciseRevisionId: targetRevId,
            position: ex.position > 0 ? ex.position : i + 1,
          },
        });
      }
      break;
    }

    case 'EXERCISE': {
      const exercise = payload.exercise;
      await tx.exerciseRevision.create({
        data: {
          revisionId,
          promptMarkdown: bodyMarkdown || exercise?.promptMarkdown || '',
          sourceExcerpt: exercise?.sourceExcerpt ?? null,
          optionsJson: (exercise?.options ?? []) as unknown as Prisma.InputJsonValue,
          hintText: exercise?.hintText ?? null,
          difficulty: exercise?.difficulty ?? 'basico',
        },
      });
      await tx.exerciseAnswerKey.create({
        data: {
          exerciseRevisionId: revisionId,
          correctOptionId: exercise?.correctOptionId ?? '',
          explanationMarkdown: exercise?.explanationMarkdown ?? '',
        },
      });
      break;
    }

    case 'TOOL': {
      const tool = payload.tool;
      const verifiedDate =
        tool?.lastVerifiedAt && Number.isFinite(Date.parse(tool.lastVerifiedAt))
          ? new Date(tool.lastVerifiedAt)
          : new Date();
      await tx.toolRevision.create({
        data: {
          revisionId,
          vendor: tool?.vendor ?? '',
          websiteUrl: tool?.websiteUrl ?? '',
          pricingModel: tool?.pricingModel ?? '',
          supportsPortuguese: tool?.supportsPortuguese ?? true,
          availableInBrazil: tool?.availableInBrazil ?? true,
          openSource: tool?.openSource ?? false,
          localExecution: tool?.localExecution ?? false,
          hasApi: tool?.hasApi ?? false,
          tasksJson: (tool?.tasks ?? []) as unknown as Prisma.InputJsonValue,
          limitsJson: { summary: tool?.limitsSummary ?? '' },
          pricingDetailsJson: {},
          lastVerifiedAt: verifiedDate,
          isFictional: false,
        },
      });
      break;
    }
  }
}

async function validateDatabaseReferences(
  tx: Prisma.TransactionClient,
  kind: EditorialContentKind,
  contentId: string,
  payload: EditorialRevisionPayload,
): Promise<EditorialFieldIssue[]> {
  const issues: EditorialFieldIssue[] = [];

  if (payload.topicSlug) {
    const topic = await tx.topic.findUnique({
      where: { slug: payload.topicSlug },
      select: { id: true },
    });
    if (!topic) {
      issues.push({ field: 'topic', message: `Tema "${payload.topicSlug}" não cadastrado.` });
    }
  }

  if (kind === 'ARTICLE' && payload.article) {
    if (payload.article.relatedConceptId) {
      const concept = await tx.content.findUnique({
        where: { id: payload.article.relatedConceptId },
        select: { id: true, kind: true, status: true },
      });
      if (
        !concept ||
        concept.kind !== ContentKind.CONCEPT ||
        concept.status === ContentStatus.ARCHIVED
      ) {
        issues.push({
          field: 'article.relatedConceptId',
          message: 'Conceito relacionado inválido ou arquivado.',
        });
      }
    }
    if (payload.article.relatedGuideId) {
      const guide = await tx.content.findUnique({
        where: { id: payload.article.relatedGuideId },
        select: { id: true, kind: true, status: true },
      });
      if (!guide || guide.kind !== ContentKind.GUIDE || guide.status === ContentStatus.ARCHIVED) {
        issues.push({
          field: 'article.relatedGuideId',
          message: 'Guia relacionado inválido ou arquivado.',
        });
      }
    }
  }

  if (kind === 'CONCEPT' && payload.concept) {
    if (payload.concept.nextGuideId) {
      const guide = await tx.content.findUnique({
        where: { id: payload.concept.nextGuideId },
        select: { id: true, kind: true, status: true },
      });
      if (!guide || guide.kind !== ContentKind.GUIDE || guide.status === ContentStatus.ARCHIVED) {
        issues.push({
          field: 'concept.nextGuideId',
          message: 'Guia seguinte referenciado não existe ou está arquivado.',
        });
      }
    }
    for (let i = 0; i < payload.concept.edges.length; i += 1) {
      const edge = payload.concept.edges[i]!;
      if (edge.toConceptId === contentId) {
        issues.push({
          field: `concept.edges[${i}].toConceptId`,
          message: 'Um conceito não pode referenciar a si mesmo.',
        });
        continue;
      }
      const target = await tx.content.findUnique({
        where: { id: edge.toConceptId },
        select: { id: true, kind: true, status: true },
      });
      if (
        !target ||
        target.kind !== ContentKind.CONCEPT ||
        target.status === ContentStatus.ARCHIVED
      ) {
        issues.push({
          field: `concept.edges[${i}].toConceptId`,
          message: 'Conceito destino da relação não existe ou está arquivado.',
        });
      }
    }
  }

  if (kind === 'GUIDE' && payload.guide) {
    for (let i = 0; i < payload.guide.lessons.length; i += 1) {
      const lesson = payload.guide.lessons[i]!;
      if (lesson.destinationContentId) {
        const dest = await tx.content.findUnique({
          where: { id: lesson.destinationContentId },
          select: { id: true, status: true },
        });
        if (!dest || dest.status === ContentStatus.ARCHIVED) {
          issues.push({
            field: `guide.lessons[${i}].destinationContentId`,
            message: 'O destino referenciado pela aula não existe ou está arquivado.',
          });
        }
      }
    }

    for (let i = 0; i < payload.guide.exercises.length; i += 1) {
      const ex = payload.guide.exercises[i]!;
      const exerciseContent = await tx.content.findUnique({
        where: { id: ex.exerciseContentId },
        select: { id: true, kind: true, status: true },
      });
      if (
        !exerciseContent ||
        exerciseContent.kind !== ContentKind.EXERCISE ||
        exerciseContent.status === ContentStatus.ARCHIVED
      ) {
        issues.push({
          field: `guide.exercises[${i}].exerciseContentId`,
          message: 'Exercício vinculado não existe ou está arquivado.',
        });
      }
    }
  }

  return issues;
}

export async function listEditorialPendenciesReport(
  prisma: PrismaClient,
): Promise<EditorialPendenciesReport> {
  const contents = await prisma.content.findMany({
    include: {
      topic: { select: { slug: true } },
      publishedRevision: {
        include: {
          author: { select: { id: true, name: true } },
          reviewedBy: { select: { id: true, name: true } },
          articleDetail: { select: { authorName: true } },
        },
      },
      draftRevision: {
        include: {
          author: { select: { id: true, name: true } },
          reviewedBy: { select: { id: true, name: true } },
          articleDetail: { select: { authorName: true } },
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  let draftsInProgress = 0;
  let awaitingReview = 0;
  let publishedWithNewDraft = 0;
  let archivedCount = 0;
  const awaitingReviewItems: AdminContentListItem[] = [];

  for (const row of contents) {
    const working = row.draftRevision ?? row.publishedRevision;
    if (!working) {
      continue;
    }

    if (row.status === ContentStatus.ARCHIVED) {
      archivedCount += 1;
    }
    if (working.editorialState === EditorialRevisionState.DRAFT) {
      draftsInProgress += 1;
      if (row.status === ContentStatus.PUBLISHED && row.draftRevision) {
        publishedWithNewDraft += 1;
      }
    } else if (working.editorialState === EditorialRevisionState.IN_REVIEW) {
      awaitingReview += 1;
      if (row.status === ContentStatus.PUBLISHED && row.draftRevision) {
        publishedWithNewDraft += 1;
      }
      awaitingReviewItems.push({
        id: row.id,
        kind: row.kind as EditorialContentKind,
        slug: row.slug,
        topic: row.topic?.slug ?? null,
        publicStatus: row.status as EditorialPublicStatus,
        currentVersion: row.currentVersion,
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
        archiveReason: row.archiveReason,
        updatedAt: row.updatedAt.toISOString(),
        publicRevision: row.publishedRevision ? mapRevisionSummary(row.publishedRevision) : null,
        workingRevision: mapRevisionSummary(working),
      });
    }
  }

  const events = await prisma.editorialEvent.findMany({
    where: {
      status: {
        in: [EditorialEventStatus.PENDING, EditorialEventStatus.FAILED],
      },
    },
    include: {
      deliveries: { orderBy: { target: 'asc' } },
    },
    orderBy: { createdAt: 'asc' },
    take: 50,
  });

  const mappedEvents: EditorialEventRecord[] = events.map((ev) => ({
    id: ev.id,
    eventType: ev.eventType,
    contentId: ev.contentId,
    revisionId: ev.revisionId,
    revisionNumber: ev.revisionNumber,
    status: ev.status,
    attempts: ev.attempts,
    lastError: ev.lastError,
    createdAt: ev.createdAt.toISOString(),
    processedAt: ev.processedAt ? ev.processedAt.toISOString() : null,
    deliveries: ev.deliveries.map((d) => ({
      target: d.target,
      status: d.status,
      attempts: d.attempts,
      executedCount: d.executedCount,
      lastError: d.lastError,
      completedAt: d.completedAt ? d.completedAt.toISOString() : null,
    })),
  }));

  const pendingEvents = mappedEvents.filter((e) => e.status === 'PENDING').length;
  const failedEvents = mappedEvents.filter((e) => e.status === 'FAILED').length;

  return {
    generatedAt: new Date().toISOString(),
    counts: {
      draftsInProgress,
      awaitingReview,
      publishedWithNewDraft,
      archivedCount,
      pendingEvents,
      failedEvents,
    },
    awaitingReviewItems,
    pendingOrFailedEvents: mappedEvents,
  };
}

@Injectable()
export class PrismaEditorialRepository implements EditorialAdminRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  private async loadDetailInTx(
    tx: Prisma.TransactionClient | PrismaClient,
    contentId: string,
  ): Promise<AdminContentDetail | null> {
    const content = await tx.content.findUnique({
      where: { id: contentId },
      include: {
        topic: { select: { slug: true } },
        publishedRevision: { include: REVISION_FULL_INCLUDE },
        draftRevision: { include: REVISION_FULL_INCLUDE },
        outgoingEdges: true,
        transitions: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!content) {
      return null;
    }

    const workingRevRow = await resolveWorkingRevision(tx, content);
    const workingRevision = mapRevisionFull(content, workingRevRow);
    const publicRevision = content.publishedRevision
      ? mapRevisionFull(content, content.publishedRevision)
      : null;

    return {
      id: content.id,
      kind: content.kind as EditorialContentKind,
      slug: content.slug,
      topic: content.topic?.slug ?? null,
      publicStatus: content.status as EditorialPublicStatus,
      currentVersion: content.currentVersion,
      publishedAt: content.publishedAt ? content.publishedAt.toISOString() : null,
      archivedAt: content.archivedAt ? content.archivedAt.toISOString() : null,
      archiveReason: content.archiveReason,
      createdAt: content.createdAt.toISOString(),
      updatedAt: content.updatedAt.toISOString(),
      publicRevision,
      workingRevision,
      availableTransitions: computeAvailableTransitions(
        content.status as EditorialPublicStatus,
        workingRevision.editorialState,
      ),
      transitions: content.transitions.map((t) => ({
        id: t.id,
        contentId: t.contentId,
        revisionId: t.revisionId,
        revisionNumber: t.revisionNumber,
        fromState: t.fromState as DomainRevisionState | null,
        toState: t.toState as DomainRevisionState,
        action: t.action,
        actorUserId: t.actorUserId,
        actorName: t.actorName,
        comment: t.comment,
        createdAt: t.createdAt.toISOString(),
      })),
    };
  }

  async listContents(query: AdminContentListQuery): Promise<AdminContentListItem[]> {
    const rows = await this.prisma.content.findMany({
      where: {
        ...(query.kind ? { kind: query.kind as ContentKind } : {}),
        ...(query.status ? { status: query.status as ContentStatus } : {}),
        ...(query.topic ? { topic: { slug: query.topic } } : {}),
        ...(query.dateFrom || query.dateTo
          ? {
              updatedAt: {
                ...(query.dateFrom ? { gte: query.dateFrom } : {}),
                ...(query.dateTo ? { lte: query.dateTo } : {}),
              },
            }
          : {}),
      },
      include: {
        topic: { select: { slug: true } },
        publishedRevision: {
          include: {
            author: { select: { id: true, name: true } },
            reviewedBy: { select: { id: true, name: true } },
            articleDetail: { select: { authorName: true } },
          },
        },
        draftRevision: {
          include: {
            author: { select: { id: true, name: true } },
            reviewedBy: { select: { id: true, name: true } },
            articleDetail: { select: { authorName: true } },
          },
        },
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });

    const items: AdminContentListItem[] = [];
    const searchLower = query.q?.toLowerCase().trim() ?? '';

    for (const row of rows) {
      let working = row.draftRevision ?? row.publishedRevision;
      if (!working) {
        working = await this.prisma.contentRevision.findFirst({
          where: { contentId: row.id },
          include: {
            author: { select: { id: true, name: true } },
            reviewedBy: { select: { id: true, name: true } },
            articleDetail: { select: { authorName: true } },
          },
          orderBy: { number: 'desc' },
        });
      }
      if (!working) {
        continue;
      }

      if (query.authorId && working.authorId !== query.authorId) {
        continue;
      }
      if (query.workingState && working.editorialState !== query.workingState) {
        continue;
      }
      if (searchLower) {
        const hay =
          `${row.slug} ${working.title} ${row.publishedRevision?.title ?? ''} ${working.author?.name ?? ''}`.toLowerCase();
        if (!hay.includes(searchLower)) {
          continue;
        }
      }

      items.push({
        id: row.id,
        kind: row.kind as EditorialContentKind,
        slug: row.slug,
        topic: row.topic?.slug ?? null,
        publicStatus: row.status as EditorialPublicStatus,
        currentVersion: row.currentVersion,
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
        archiveReason: row.archiveReason,
        updatedAt: row.updatedAt.toISOString(),
        publicRevision: row.publishedRevision ? mapRevisionSummary(row.publishedRevision) : null,
        workingRevision: mapRevisionSummary(working),
      });
    }

    return items;
  }

  async getContentDetail(contentId: string): Promise<AdminContentDetail | null> {
    return this.loadDetailInTx(this.prisma, contentId);
  }

  async getRevisionForPreview(
    contentId: string,
    revisionId?: string | null,
  ): Promise<AdminContentPreview | null> {
    const detail = await this.loadDetailInTx(this.prisma, contentId);
    if (!detail) {
      return null;
    }

    let previewRevision = detail.workingRevision;
    if (revisionId && revisionId !== detail.workingRevision.id) {
      if (detail.publicRevision && detail.publicRevision.id === revisionId) {
        previewRevision = detail.publicRevision;
      } else {
        const contentRow = await this.prisma.content.findUnique({
          where: { id: contentId },
          include: {
            topic: { select: { slug: true } },
            outgoingEdges: true,
          },
        });
        const revRow = await this.prisma.contentRevision.findFirst({
          where: { id: revisionId, contentId },
          include: REVISION_FULL_INCLUDE,
        });
        if (!contentRow || !revRow) {
          return null;
        }
        previewRevision = mapRevisionFull(contentRow, revRow);
      }
    }

    const diffsAgainstPublic = computeRevisionDiff(
      detail.publicRevision ? toComparableSnapshot(detail.publicRevision) : null,
      toComparableSnapshot(previewRevision),
    );

    return {
      contentId: detail.id,
      kind: detail.kind,
      slug: detail.slug,
      topic: detail.topic,
      publicStatus: detail.publicStatus,
      currentVersion: detail.currentVersion,
      previewRevision,
      publicRevision: detail.publicRevision,
      diffsAgainstPublic,
    };
  }

  async createContent(input: CreateAdminContentInput): Promise<AdminContentDetail> {
    const contentId = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.content.findUnique({
        where: {
          kind_slug: {
            kind: input.kind as ContentKind,
            slug: input.slug,
          },
        },
        select: { id: true },
      });

      if (existing) {
        throw new ApiDomainError({
          code: 'SLUG_CONFLICT',
          message: 'Já existe um conteúdo deste tipo cadastrado com este slug.',
          statusCode: 409,
          details: [{ field: 'slug', message: 'Escolha um slug único para este tipo.' }],
        });
      }

      let topicId: string | null = null;
      if (input.topicSlug) {
        const topic = await tx.topic.findUnique({
          where: { slug: input.topicSlug },
          select: { id: true },
        });
        if (!topic) {
          throw new ApiDomainError({
            code: 'INVALID_INPUT',
            message: 'Tema informado não encontrado.',
            statusCode: 400,
            details: [{ field: 'topic', message: 'Informe um tema cadastrado.' }],
          });
        }
        topicId = topic.id;
      }

      const id = shortId(KIND_PREFIX[input.kind]);
      const revisionId = `rev_${id}_1`;

      await tx.content.create({
        data: {
          id,
          kind: input.kind as ContentKind,
          slug: input.slug,
          topicId,
          status: ContentStatus.DRAFT,
          currentVersion: 1,
          origin: ContentOrigin.EDITORIAL,
        },
      });

      await tx.contentRevision.create({
        data: {
          id: revisionId,
          contentId: id,
          number: 1,
          editorialState: EditorialRevisionState.DRAFT,
          authorId: input.actorId,
          title: input.title,
          summary: input.summary,
          wordCount: input.wordCount,
          documentJson: input.document as unknown as Prisma.InputJsonValue,
          data: {
            editorialState: 'DRAFT',
            ...(input.kind === 'ARTICLE' && input.payload.article
              ? {
                  ...(input.payload.article.articleType
                    ? { articleType: input.payload.article.articleType }
                    : {}),
                  ...(input.payload.article.imageUrl
                    ? {
                        imageUrl: input.payload.article.imageUrl,
                        imageAlt: input.payload.article.imageAlt ?? input.title,
                        imageAuthorized: Boolean(input.payload.article.imageAuthorized),
                      }
                    : {}),
                }
              : {}),
          },
        },
      });

      await createTypeDetailRows(tx, {
        contentId: id,
        revisionId,
        kind: input.kind,
        payload: input.payload,
        document: input.document,
        readingMinutes: input.readingMinutes,
        actorName: input.actorName,
      });

      await tx.content.update({
        where: { id },
        data: { draftRevisionId: revisionId },
      });

      await tx.editorialTransition.create({
        data: {
          id: shortId('etr'),
          contentId: id,
          revisionId,
          revisionNumber: 1,
          fromState: null,
          toState: EditorialRevisionState.DRAFT,
          action: 'CREATE_DRAFT',
          actorUserId: input.actorId,
          actorName: input.actorName,
          comment: 'Criação do rascunho inicial.',
        },
      });

      return id;
    });

    const detail = await this.loadDetailInTx(this.prisma, contentId);
    if (!detail) {
      throw new ApiDomainError({
        code: 'INTERNAL_ERROR',
        message: 'Falha ao carregar conteúdo recém-criado.',
        statusCode: 500,
      });
    }
    return detail;
  }

  async saveNewRevision(input: SaveContentRevisionInput): Promise<AdminContentDetail> {
    await this.prisma.$transaction(async (tx) => {
      // Lock pessimista na linha do conteúdo para garantir atomicidade do controle otimista de versão
      const lockedRows = await tx.$queryRaw<Array<{ id: string; current_version: number }>>`
        SELECT "id", "current_version" FROM "contents" WHERE "id" = ${input.contentId} FOR UPDATE
      `;
      if (lockedRows.length === 0) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const content = await tx.content.findUnique({
        where: { id: input.contentId },
        include: {
          topic: { select: { slug: true } },
          publishedRevision: { include: REVISION_FULL_INCLUDE },
          draftRevision: { include: REVISION_FULL_INCLUDE },
          outgoingEdges: true,
          transitions: { orderBy: { createdAt: 'desc' } },
        },
      });
      if (!content) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const workingRow = await resolveWorkingRevision(tx, content);
      const currentVersion = content.currentVersion;

      if (input.baseVersion !== currentVersion) {
        const latestMapped = mapRevisionFull(content, workingRow);
        throw new ApiDomainError({
          code: 'REVISION_CONFLICT',
          message: `Conflito de edição: você editava a versão ${input.baseVersion}, mas a versão atual já é ${currentVersion}. Copie seu texto local antes de recarregar.`,
          statusCode: 409,
          currentVersion,
          currentSnapshot: {
            version: currentVersion,
            revisionId: latestMapped.id,
            title: latestMapped.title,
            slug: latestMapped.payload.slug,
            topic: latestMapped.payload.topicSlug,
            summary: latestMapped.summary,
            bodyText: extractPlainTextFromDocument(latestMapped.document),
            authorName: latestMapped.authorName,
            updatedAt: latestMapped.createdAt,
          },
        });
      }

      const transition = evaluateEditorialTransition({
        action: 'SAVE_REVISION',
        publicStatus: content.status as EditorialPublicStatus,
        workingRevisionState: workingRow.editorialState as DomainRevisionState,
      });

      if (!transition.allowed) {
        throw new ApiDomainError({
          code: 'INVALID_STATE_TRANSITION',
          message: transition.reason ?? 'Transição editorial não permitida.',
          statusCode: 409,
        });
      }

      // Bloqueia remoção do único destino de uma aula sem substituição (Prompt 07)
      if (content.kind === ContentKind.GUIDE) {
        const previousLessons: GuideLessonInput[] = (workingRow.guideDetail?.lessons ?? []).map(
          (l) => ({
            id: l.id,
            position: l.position,
            kind: l.kind,
            title: l.title,
            bodyMarkdown: l.bodyMarkdown,
            destinationContentId: l.destinationContentId,
          }),
        );
        const nextLessons = input.payload.guide?.lessons ?? [];
        const lessonIssues = validateLessonDestinationRetention(previousLessons, nextLessons);
        if (lessonIssues.length > 0) {
          throw new ApiDomainError({
            code: 'LESSON_DESTINATION_REQUIRED',
            message: lessonIssues[0]!.message,
            statusCode: 422,
            details: lessonIssues.map((i) => ({ field: i.field, message: i.message })),
          });
        }
      }

      if (input.slug !== content.slug) {
        const slugConflict = await tx.content.findUnique({
          where: {
            kind_slug: {
              kind: content.kind,
              slug: input.slug,
            },
          },
          select: { id: true },
        });
        if (slugConflict && slugConflict.id !== content.id) {
          throw new ApiDomainError({
            code: 'SLUG_CONFLICT',
            message: 'Outro conteúdo deste tipo já utiliza o slug informado.',
            statusCode: 409,
            details: [{ field: 'slug', message: 'Escolha um slug único.' }],
          });
        }
      }

      let topicId = content.topicId;
      if (input.topicSlug !== (content.topic?.slug ?? null)) {
        if (!input.topicSlug) {
          topicId = null;
        } else {
          const topic = await tx.topic.findUnique({
            where: { slug: input.topicSlug },
            select: { id: true },
          });
          if (!topic) {
            throw new ApiDomainError({
              code: 'INVALID_INPUT',
              message: 'Tema informado não encontrado.',
              statusCode: 400,
              details: [{ field: 'topic', message: 'Informe um tema cadastrado.' }],
            });
          }
          topicId = topic.id;
        }
      }

      const nextVersion = currentVersion + 1;
      const newRevisionId = `rev_${content.id}_${nextVersion}_${crypto.randomBytes(3).toString('hex')}`;

      await tx.contentRevision.create({
        data: {
          id: newRevisionId,
          contentId: content.id,
          number: nextVersion,
          editorialState: EditorialRevisionState.DRAFT,
          authorId: input.actorId,
          title: input.title,
          summary: input.summary,
          wordCount: input.wordCount,
          documentJson: input.document as unknown as Prisma.InputJsonValue,
          data: {
            editorialState: 'DRAFT',
            parentRevisionId: workingRow.id,
            ...(content.kind === 'ARTICLE' && input.payload.article
              ? {
                  ...(input.payload.article.articleType
                    ? { articleType: input.payload.article.articleType }
                    : {}),
                  ...(input.payload.article.imageUrl
                    ? {
                        imageUrl: input.payload.article.imageUrl,
                        imageAlt: input.payload.article.imageAlt ?? input.title,
                        imageAuthorized: Boolean(input.payload.article.imageAuthorized),
                      }
                    : {}),
                }
              : {}),
          },
        },
      });

      await createTypeDetailRows(tx, {
        contentId: content.id,
        revisionId: newRevisionId,
        kind: content.kind as EditorialContentKind,
        payload: input.payload,
        document: input.document,
        readingMinutes: input.readingMinutes,
        actorName: input.actorName,
      });

      // Atualiza apenas a versão de trabalho (draftRevisionId) e currentVersion;
      // publishedRevisionId permanece inalterado para leitores públicos!
      await tx.content.update({
        where: { id: content.id },
        data: {
          slug: input.slug,
          topicId,
          draftRevisionId: newRevisionId,
          currentVersion: nextVersion,
        },
      });

      await tx.editorialTransition.create({
        data: {
          id: shortId('etr'),
          contentId: content.id,
          revisionId: newRevisionId,
          revisionNumber: nextVersion,
          fromState: workingRow.editorialState,
          toState: EditorialRevisionState.DRAFT,
          action: 'SAVE_REVISION',
          actorUserId: input.actorId,
          actorName: input.actorName,
          comment: input.comment ?? `Nova revisão v${nextVersion} salva em rascunho.`,
        },
      });
    });

    const detail = await this.loadDetailInTx(this.prisma, input.contentId);
    if (!detail) {
      throw new ApiDomainError({
        code: 'CONTENT_NOT_FOUND',
        message: 'Conteúdo editorial não encontrado.',
        statusCode: 404,
      });
    }
    return detail;
  }

  async submitRevision(input: SubmitRevisionInput): Promise<AdminContentDetail> {
    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "contents" WHERE "id" = ${input.contentId} FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const content = await tx.content.findUnique({
        where: { id: input.contentId },
        include: {
          topic: { select: { slug: true } },
          publishedRevision: { include: REVISION_FULL_INCLUDE },
          draftRevision: { include: REVISION_FULL_INCLUDE },
          outgoingEdges: true,
          transitions: { orderBy: { createdAt: 'desc' } },
        },
      });
      if (!content) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const workingRow = await resolveWorkingRevision(tx, content);
      if (workingRow.id !== input.revisionId) {
        throw new ApiDomainError({
          code: 'REVISION_CONFLICT',
          message: `A revisão "${input.revisionId}" não é mais a revisão ativa de trabalho (versão atual: ${content.currentVersion}).`,
          statusCode: 409,
          currentVersion: content.currentVersion,
        });
      }

      const transition = evaluateEditorialTransition({
        action: 'SUBMIT_REVIEW',
        publicStatus: content.status as EditorialPublicStatus,
        workingRevisionState: workingRow.editorialState as DomainRevisionState,
      });

      if (!transition.allowed) {
        throw new ApiDomainError({
          code: 'INVALID_STATE_TRANSITION',
          message: transition.reason ?? 'Não é possível enviar esta revisão para análise.',
          statusCode: 409,
        });
      }

      const mapped = mapRevisionFull(content, workingRow);
      const fieldIssues = validateForEditorialSubmission(
        content.kind as EditorialContentKind,
        mapped.payload,
      );
      const refIssues = await validateDatabaseReferences(
        tx,
        content.kind as EditorialContentKind,
        content.id,
        mapped.payload,
      );

      const allIssues = [...fieldIssues, ...refIssues];
      if (allIssues.length > 0) {
        throw new ApiDomainError({
          code: 'EDITORIAL_VALIDATION_FAILED',
          message:
            'Preencha todos os campos obrigatórios e referências válidas antes de enviar para revisão.',
          statusCode: 400,
          details: allIssues.map((issue) => ({ field: issue.field, message: issue.message })),
        });
      }

      await tx.contentRevision.update({
        where: { id: workingRow.id },
        data: {
          editorialState: EditorialRevisionState.IN_REVIEW,
        },
      });

      await tx.editorialTransition.create({
        data: {
          id: shortId('etr'),
          contentId: content.id,
          revisionId: workingRow.id,
          revisionNumber: workingRow.number,
          fromState: EditorialRevisionState.DRAFT,
          toState: EditorialRevisionState.IN_REVIEW,
          action: 'SUBMIT_REVIEW',
          actorUserId: input.actorId,
          actorName: input.actorName,
          comment: input.comment ?? 'Enviado para revisão editorial.',
        },
      });
    });

    const detail = await this.loadDetailInTx(this.prisma, input.contentId);
    if (!detail) {
      throw new ApiDomainError({
        code: 'CONTENT_NOT_FOUND',
        message: 'Conteúdo editorial não encontrado.',
        statusCode: 404,
      });
    }
    return detail;
  }

  async returnRevisionToDraft(input: ReturnToDraftInput): Promise<AdminContentDetail> {
    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "contents" WHERE "id" = ${input.contentId} FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const content = await tx.content.findUnique({
        where: { id: input.contentId },
        include: {
          topic: { select: { slug: true } },
          publishedRevision: { include: REVISION_FULL_INCLUDE },
          draftRevision: { include: REVISION_FULL_INCLUDE },
          outgoingEdges: true,
          transitions: { orderBy: { createdAt: 'desc' } },
        },
      });
      if (!content) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const workingRow = await resolveWorkingRevision(tx, content);
      if (workingRow.id !== input.revisionId) {
        throw new ApiDomainError({
          code: 'REVISION_CONFLICT',
          message: `Revisão "${input.revisionId}" desatualizada (versão atual: ${content.currentVersion}).`,
          statusCode: 409,
          currentVersion: content.currentVersion,
        });
      }

      const transition = evaluateEditorialTransition({
        action: 'RETURN_TO_DRAFT',
        publicStatus: content.status as EditorialPublicStatus,
        workingRevisionState: workingRow.editorialState as DomainRevisionState,
      });
      if (!transition.allowed) {
        throw new ApiDomainError({
          code: 'INVALID_STATE_TRANSITION',
          message: transition.reason ?? 'Transição não permitida.',
          statusCode: 409,
        });
      }

      await tx.contentRevision.update({
        where: { id: workingRow.id },
        data: {
          editorialState: EditorialRevisionState.DRAFT,
        },
      });

      await tx.editorialTransition.create({
        data: {
          id: shortId('etr'),
          contentId: content.id,
          revisionId: workingRow.id,
          revisionNumber: workingRow.number,
          fromState: EditorialRevisionState.IN_REVIEW,
          toState: EditorialRevisionState.DRAFT,
          action: 'RETURN_TO_DRAFT',
          actorUserId: input.actorId,
          actorName: input.actorName,
          comment: input.comment ?? 'Devolvido para ajustes em rascunho.',
        },
      });
    });

    const detail = await this.loadDetailInTx(this.prisma, input.contentId);
    if (!detail) {
      throw new ApiDomainError({
        code: 'CONTENT_NOT_FOUND',
        message: 'Conteúdo editorial não encontrado.',
        statusCode: 404,
      });
    }
    return detail;
  }

  async publishRevision(input: PublishRevisionInput): Promise<PublishRevisionOutput> {
    const eventId = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string; current_version: number }>>`
        SELECT "id", "current_version" FROM "contents" WHERE "id" = ${input.contentId} FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const content = await tx.content.findUnique({
        where: { id: input.contentId },
        include: {
          topic: { select: { slug: true } },
          publishedRevision: { include: REVISION_FULL_INCLUDE },
          draftRevision: { include: REVISION_FULL_INCLUDE },
          outgoingEdges: true,
          transitions: { orderBy: { createdAt: 'desc' } },
        },
      });
      if (!content) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      if (content.currentVersion !== input.version) {
        throw new ApiDomainError({
          code: 'REVISION_CONFLICT',
          message: `Conflito ao publicar: a versão esperada (${input.version}) difere da versão atual (${content.currentVersion}).`,
          statusCode: 409,
          currentVersion: content.currentVersion,
        });
      }

      const targetRevision = await tx.contentRevision.findFirst({
        where: { id: input.revisionId, contentId: content.id },
        include: REVISION_FULL_INCLUDE,
      });

      if (!targetRevision) {
        throw new ApiDomainError({
          code: 'REVISION_NOT_FOUND',
          message: 'Revisão informada para publicação não encontrada neste conteúdo.',
          statusCode: 404,
        });
      }

      if (targetRevision.number !== input.version) {
        throw new ApiDomainError({
          code: 'REVISION_CONFLICT',
          message: `A revisão "${input.revisionId}" pertence à versão ${targetRevision.number}, mas foi informada a versão ${input.version}.`,
          statusCode: 409,
          currentVersion: content.currentVersion,
        });
      }

      const transition = evaluateEditorialTransition({
        action: 'PUBLISH',
        publicStatus: content.status as EditorialPublicStatus,
        workingRevisionState: targetRevision.editorialState as DomainRevisionState,
      });

      if (!transition.allowed) {
        throw new ApiDomainError({
          code: 'INVALID_STATE_TRANSITION',
          message: transition.reason ?? 'A revisão não pode ser publicada no estado atual.',
          statusCode: 409,
        });
      }

      const mapped = mapRevisionFull(content, targetRevision);
      const fieldIssues = validateForEditorialSubmission(
        content.kind as EditorialContentKind,
        mapped.payload,
      );
      const refIssues = await validateDatabaseReferences(
        tx,
        content.kind as EditorialContentKind,
        content.id,
        mapped.payload,
      );
      const allIssues = [...fieldIssues, ...refIssues];
      if (allIssues.length > 0) {
        throw new ApiDomainError({
          code: 'EDITORIAL_VALIDATION_FAILED',
          message: 'A revisão não atende aos requisitos obrigatórios para publicação.',
          statusCode: 400,
          details: allIssues.map((issue) => ({ field: issue.field, message: issue.message })),
        });
      }

      const now = new Date();
      const publishedAt = content.publishedAt ?? now;

      await tx.contentRevision.update({
        where: { id: targetRevision.id },
        data: {
          editorialState: EditorialRevisionState.PUBLISHED,
          reviewedById: input.actorId,
          reviewedAt: now,
        },
      });

      if (content.kind === ContentKind.ARTICLE && targetRevision.articleDetail) {
        await tx.articleRevision.update({
          where: { revisionId: targetRevision.id },
          data: { reviewedAt: now },
        });
      }

      await tx.content.update({
        where: { id: content.id },
        data: {
          status: ContentStatus.PUBLISHED,
          publishedRevisionId: targetRevision.id,
          draftRevisionId:
            content.draftRevisionId === targetRevision.id ? null : content.draftRevisionId,
          publishedAt,
          archiveReason: null,
          archivedAt: null,
          archivedById: null,
        },
      });

      await tx.editorialTransition.create({
        data: {
          id: shortId('etr'),
          contentId: content.id,
          revisionId: targetRevision.id,
          revisionNumber: targetRevision.number,
          fromState: EditorialRevisionState.IN_REVIEW,
          toState: EditorialRevisionState.PUBLISHED,
          action: 'PUBLISH',
          actorUserId: input.actorId,
          actorName: input.actorName,
          comment: input.comment ?? `Revisão v${targetRevision.number} publicada.`,
        },
      });

      await tx.auditLog.create({
        data: {
          id: shortId('aud'),
          actorUserId: input.actorId,
          actorLabel: input.actorName,
          targetUserId: input.actorId,
          action: 'EDITORIAL_CONTENT_PUBLISHED',
          previousRoles: [],
          newRoles: [],
          metadataJson: {
            contentId: content.id,
            kind: content.kind,
            slug: content.slug,
            revisionId: targetRevision.id,
            version: targetRevision.number,
          },
        },
      });

      const createdEventId = shortId('evt');
      await tx.editorialEvent.create({
        data: {
          id: createdEventId,
          eventType: EditorialEventType.ContentPublished,
          contentId: content.id,
          revisionId: targetRevision.id,
          revisionNumber: targetRevision.number,
          status: EditorialEventStatus.PENDING,
          payloadJson: {
            eventId: createdEventId,
            eventType: 'ContentPublished',
            contentId: content.id,
            kind: content.kind,
            slug: content.slug,
            topicSlug: content.topic?.slug ?? null,
            revisionId: targetRevision.id,
            version: targetRevision.number,
            publishedAt: publishedAt.toISOString(),
          },
        },
      });

      return createdEventId;
    });

    const detail = await this.loadDetailInTx(this.prisma, input.contentId);
    if (!detail) {
      throw new ApiDomainError({
        code: 'CONTENT_NOT_FOUND',
        message: 'Conteúdo editorial não encontrado.',
        statusCode: 404,
      });
    }

    return { detail, eventId };
  }

  async archiveContent(input: ArchiveContentInput): Promise<ArchiveContentOutput> {
    const eventId = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string; current_version: number }>>`
        SELECT "id", "current_version" FROM "contents" WHERE "id" = ${input.contentId} FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const content = await tx.content.findUnique({
        where: { id: input.contentId },
        include: {
          topic: { select: { slug: true } },
          publishedRevision: { include: REVISION_FULL_INCLUDE },
          draftRevision: { include: REVISION_FULL_INCLUDE },
          outgoingEdges: true,
          transitions: { orderBy: { createdAt: 'desc' } },
        },
      });
      if (!content) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      if (
        input.version !== null &&
        input.version !== undefined &&
        content.currentVersion !== input.version
      ) {
        throw new ApiDomainError({
          code: 'REVISION_CONFLICT',
          message: `Conflito ao arquivar: a versão esperada (${input.version}) difere da versão atual (${content.currentVersion}).`,
          statusCode: 409,
          currentVersion: content.currentVersion,
        });
      }

      const workingRow = await resolveWorkingRevision(tx, content);
      const transition = evaluateEditorialTransition({
        action: 'ARCHIVE',
        publicStatus: content.status as EditorialPublicStatus,
        workingRevisionState: workingRow.editorialState as DomainRevisionState,
      });
      if (!transition.allowed) {
        throw new ApiDomainError({
          code: 'INVALID_STATE_TRANSITION',
          message: transition.reason ?? 'Este conteúdo já está arquivado.',
          statusCode: 409,
        });
      }

      // Bloqueia arquivamento caso este conteúdo seja o único destino vinculado a uma aula de guia ativo
      const referencingLessons = await tx.lesson.findMany({
        where: {
          destinationContentId: content.id,
          guideRevision: {
            revision: {
              content: {
                status: { not: ContentStatus.ARCHIVED },
              },
            },
          },
        },
        include: {
          guideRevision: {
            include: {
              lessons: { select: { id: true, destinationContentId: true } },
              revision: {
                select: {
                  id: true,
                  content: {
                    select: {
                      id: true,
                      slug: true,
                      publishedRevisionId: true,
                      draftRevisionId: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      for (const refLesson of referencingLessons) {
        const parentContent = refLesson.guideRevision.revision.content;
        const isCurrentGuideRevision =
          parentContent.publishedRevisionId === refLesson.guideRevision.revision.id ||
          parentContent.draftRevisionId === refLesson.guideRevision.revision.id;
        if (!isCurrentGuideRevision) {
          continue;
        }
        const destinationsInGuide = refLesson.guideRevision.lessons.filter(
          (l) => l.destinationContentId !== null,
        );
        if (destinationsInGuide.length <= 1) {
          throw new ApiDomainError({
            code: 'SOLE_LESSON_DESTINATION_REFERENCED',
            message: `Não é possível arquivar "${content.slug}" porque ele é o único destino da aula "${refLesson.title}" no guia "${parentContent.slug}". Substitua o destino da aula antes de arquivar.`,
            statusCode: 409,
          });
        }
      }

      const now = new Date();
      await tx.content.update({
        where: { id: content.id },
        data: {
          status: ContentStatus.ARCHIVED,
          archiveReason: input.reason,
          archivedAt: now,
          archivedById: input.actorId,
        },
      });

      if (workingRow.editorialState !== EditorialRevisionState.PUBLISHED) {
        await tx.contentRevision.update({
          where: { id: workingRow.id },
          data: { editorialState: EditorialRevisionState.ARCHIVED },
        });
      }

      await tx.editorialTransition.create({
        data: {
          id: shortId('etr'),
          contentId: content.id,
          revisionId: workingRow.id,
          revisionNumber: workingRow.number,
          fromState: workingRow.editorialState,
          toState: EditorialRevisionState.ARCHIVED,
          action: 'ARCHIVE',
          actorUserId: input.actorId,
          actorName: input.actorName,
          comment: input.reason,
        },
      });

      await tx.auditLog.create({
        data: {
          id: shortId('aud'),
          actorUserId: input.actorId,
          actorLabel: input.actorName,
          targetUserId: input.actorId,
          action: 'EDITORIAL_CONTENT_ARCHIVED',
          previousRoles: [],
          newRoles: [],
          metadataJson: {
            contentId: content.id,
            kind: content.kind,
            slug: content.slug,
            reason: input.reason,
          },
        },
      });

      const createdEventId = shortId('evt');
      await tx.editorialEvent.create({
        data: {
          id: createdEventId,
          eventType: EditorialEventType.ContentArchived,
          contentId: content.id,
          revisionId: workingRow.id,
          revisionNumber: content.currentVersion,
          status: EditorialEventStatus.PENDING,
          payloadJson: {
            eventId: createdEventId,
            eventType: 'ContentArchived',
            contentId: content.id,
            kind: content.kind,
            slug: content.slug,
            reason: input.reason,
            archivedAt: now.toISOString(),
          },
        },
      });

      return createdEventId;
    });

    const detail = await this.loadDetailInTx(this.prisma, input.contentId);
    if (!detail) {
      throw new ApiDomainError({
        code: 'CONTENT_NOT_FOUND',
        message: 'Conteúdo editorial não encontrado.',
        statusCode: 404,
      });
    }

    return { detail, eventId };
  }

  async restoreArchivedToDraft(input: RestoreDraftInput): Promise<AdminContentDetail> {
    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "contents" WHERE "id" = ${input.contentId} FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const content = await tx.content.findUnique({
        where: { id: input.contentId },
        include: {
          topic: { select: { slug: true } },
          publishedRevision: { include: REVISION_FULL_INCLUDE },
          draftRevision: { include: REVISION_FULL_INCLUDE },
          outgoingEdges: true,
          transitions: { orderBy: { createdAt: 'desc' } },
        },
      });
      if (!content) {
        throw new ApiDomainError({
          code: 'CONTENT_NOT_FOUND',
          message: 'Conteúdo editorial não encontrado.',
          statusCode: 404,
        });
      }

      const workingRow = await resolveWorkingRevision(tx, content);
      const transition = evaluateEditorialTransition({
        action: 'RESTORE_DRAFT',
        publicStatus: content.status as EditorialPublicStatus,
        workingRevisionState: workingRow.editorialState as DomainRevisionState,
      });
      if (!transition.allowed) {
        throw new ApiDomainError({
          code: 'INVALID_STATE_TRANSITION',
          message: transition.reason ?? 'Somente conteúdos arquivados podem ser reabertos.',
          statusCode: 409,
        });
      }

      const mapped = mapRevisionFull(content, workingRow);
      const nextVersion = content.currentVersion + 1;
      const newRevisionId = `rev_${content.id}_${nextVersion}_${crypto.randomBytes(3).toString('hex')}`;

      await tx.contentRevision.create({
        data: {
          id: newRevisionId,
          contentId: content.id,
          number: nextVersion,
          editorialState: EditorialRevisionState.DRAFT,
          authorId: input.actorId,
          title: mapped.title,
          summary: mapped.summary,
          wordCount: mapped.wordCount,
          documentJson: mapped.document as unknown as Prisma.InputJsonValue,
          data: { editorialState: 'DRAFT', restoredFromRevisionId: workingRow.id },
        },
      });

      await createTypeDetailRows(tx, {
        contentId: content.id,
        revisionId: newRevisionId,
        kind: content.kind as EditorialContentKind,
        payload: mapped.payload,
        document: mapped.document,
        readingMinutes: Math.max(1, Math.ceil(mapped.wordCount / 200)),
        actorName: input.actorName,
      });

      await tx.content.update({
        where: { id: content.id },
        data: {
          status: ContentStatus.DRAFT,
          publishedRevisionId: null,
          draftRevisionId: newRevisionId,
          currentVersion: nextVersion,
          archiveReason: null,
          archivedAt: null,
          archivedById: null,
        },
      });

      await tx.editorialTransition.create({
        data: {
          id: shortId('etr'),
          contentId: content.id,
          revisionId: newRevisionId,
          revisionNumber: nextVersion,
          fromState: EditorialRevisionState.ARCHIVED,
          toState: EditorialRevisionState.DRAFT,
          action: 'RESTORE_DRAFT',
          actorUserId: input.actorId,
          actorName: input.actorName,
          comment: input.comment ?? 'Conteúdo arquivado reaberto como novo rascunho.',
        },
      });
    });

    const detail = await this.loadDetailInTx(this.prisma, input.contentId);
    if (!detail) {
      throw new ApiDomainError({
        code: 'CONTENT_NOT_FOUND',
        message: 'Conteúdo editorial não encontrado.',
        statusCode: 404,
      });
    }
    return detail;
  }

  async listPendencies(): Promise<EditorialPendenciesReport> {
    return listEditorialPendenciesReport(this.prisma);
  }

  async listReferences(): Promise<EditorialReferencesCatalog> {
    const [topics, authors, concepts, guides, exercises] = await Promise.all([
      this.prisma.topic.findMany({
        select: { slug: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.user.findMany({
        where: {
          OR: [
            { roles: { some: { role: { in: ['EDITOR', 'ADMIN'] } } } },
            { authoredRevisions: { some: {} } },
          ],
        },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.content.findMany({
        where: { kind: ContentKind.CONCEPT },
        select: {
          id: true,
          slug: true,
          status: true,
          publishedRevision: { select: { title: true } },
          draftRevision: { select: { title: true } },
        },
        orderBy: { slug: 'asc' },
      }),
      this.prisma.content.findMany({
        where: { kind: ContentKind.GUIDE },
        select: {
          id: true,
          slug: true,
          status: true,
          publishedRevision: { select: { title: true } },
          draftRevision: { select: { title: true } },
        },
        orderBy: { slug: 'asc' },
      }),
      this.prisma.content.findMany({
        where: { kind: ContentKind.EXERCISE },
        select: {
          id: true,
          slug: true,
          status: true,
          publishedRevision: { select: { title: true } },
          draftRevision: { select: { title: true } },
        },
        orderBy: { slug: 'asc' },
      }),
    ]);

    return {
      topics,
      authors,
      concepts: concepts.map((c) => ({
        id: c.id,
        slug: c.slug,
        title: c.publishedRevision?.title ?? c.draftRevision?.title ?? c.slug,
        status: c.status as EditorialPublicStatus,
      })),
      guides: guides.map((g) => ({
        id: g.id,
        slug: g.slug,
        title: g.publishedRevision?.title ?? g.draftRevision?.title ?? g.slug,
        status: g.status as EditorialPublicStatus,
      })),
      exercises: exercises.map((e) => ({
        id: e.id,
        slug: e.slug,
        title: e.publishedRevision?.title ?? e.draftRevision?.title ?? e.slug,
        status: e.status as EditorialPublicStatus,
      })),
    };
  }
}
