import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  ContentKind,
  ContentOrigin,
  ContentStatus,
  PrismaClient,
  UserRole,
  type Prisma,
} from '@prisma/client';
import {
  DEMO_ARTICLES,
  DEMO_CONCEPT_EDGES,
  DEMO_CONCEPTS,
  DEMO_EXERCISES,
  DEMO_GUIDES,
  DEMO_ORIGIN_NOTICE,
  DEMO_TOOLS,
  DEMO_TOPICS,
  type GuideKey,
} from './seed-manifest.js';

export class SeedEnvironmentError extends Error {
  constructor(nodeEnv: string) {
    super(
      `Carga de demonstração bloqueada para NODE_ENV="${nodeEnv}". Execute apenas em development ou test.`,
    );
    this.name = 'SeedEnvironmentError';
  }
}

export class SeedSlugConflictError extends Error {
  readonly kind: ContentKind;
  readonly slug: string;
  readonly existingContentId: string;

  constructor(kind: ContentKind, slug: string, existingContentId: string) {
    super(
      `Conflito com conteúdo real existente (${kind}:${slug}, id=${existingContentId}). Seed abortado sem alterações.`,
    );
    this.name = 'SeedSlugConflictError';
    this.kind = kind;
    this.slug = slug;
    this.existingContentId = existingContentId;
  }
}

export interface DemoSeedSummary {
  readonly topics: number;
  readonly publishedArticles: number;
  readonly draftArticles: number;
  readonly concepts: number;
  readonly conceptEdges: number;
  readonly guides: number;
  readonly lessons: number;
  readonly workedExamples: number;
  readonly exercises: number;
  readonly guideExercises: number;
  readonly tools: number;
}

const DEMO_AUTHOR_ID = 'usr_01J0000000000000000000000';
const DEMO_AUTHOR_EMAIL = 'editorial.demo@exemplo.orbyze.invalid';

function assertAllowedSeedEnvironment(nodeEnv?: string): void {
  const effective = (nodeEnv ?? process.env.NODE_ENV ?? 'development').trim().toLowerCase();
  if (effective !== 'development' && effective !== 'test') {
    throw new SeedEnvironmentError(effective);
  }
}

interface ManifestIdentityCheck {
  readonly kind: ContentKind;
  readonly slug: string;
  readonly manifestKey: string;
  readonly contentId: string;
}

function collectManifestIdentities(): ManifestIdentityCheck[] {
  return [
    ...DEMO_ARTICLES.map((a) => ({
      kind: ContentKind.ARTICLE,
      slug: a.slug,
      manifestKey: a.manifestKey,
      contentId: a.contentId,
    })),
    ...DEMO_CONCEPTS.map((c) => ({
      kind: ContentKind.CONCEPT,
      slug: c.slug,
      manifestKey: c.manifestKey,
      contentId: c.contentId,
    })),
    ...DEMO_GUIDES.map((g) => ({
      kind: ContentKind.GUIDE,
      slug: g.slug,
      manifestKey: g.manifestKey,
      contentId: g.contentId,
    })),
    ...DEMO_EXERCISES.map((e) => ({
      kind: ContentKind.EXERCISE,
      slug: e.slug,
      manifestKey: e.manifestKey,
      contentId: e.contentId,
    })),
    ...DEMO_TOOLS.map((t) => ({
      kind: ContentKind.TOOL,
      slug: t.slug,
      manifestKey: t.manifestKey,
      contentId: t.contentId,
    })),
  ];
}

async function upsertContentWithRevision(
  tx: Prisma.TransactionClient,
  params: {
    contentId: string;
    revisionId: string;
    kind: ContentKind;
    slug: string;
    topicId: string;
    status: ContentStatus;
    publishedAt: Date | null;
    manifestKey: string;
    title: string;
    summary: string;
    data: Prisma.InputJsonValue;
  },
): Promise<void> {
  // 1. Garante a raiz Content primeiro (sem apontar published/draft antes de criar a revisão)
  await tx.content.upsert({
    where: { id: params.contentId },
    create: {
      id: params.contentId,
      kind: params.kind,
      slug: params.slug,
      topicId: params.topicId,
      status: ContentStatus.DRAFT,
      origin: ContentOrigin.DEMO_SEED,
      manifestKey: params.manifestKey,
    },
    update: {
      slug: params.slug,
      topicId: params.topicId,
      origin: ContentOrigin.DEMO_SEED,
      manifestKey: params.manifestKey,
    },
  });

  // 2. Cria ou atualiza a revisão sintética v1 do manifesto
  await tx.contentRevision.upsert({
    where: { id: params.revisionId },
    create: {
      id: params.revisionId,
      contentId: params.contentId,
      number: 1,
      authorId: DEMO_AUTHOR_ID,
      title: params.title,
      summary: params.summary,
      data: params.data,
    },
    update: {
      title: params.title,
      summary: params.summary,
      data: params.data,
    },
  });

  // 3. Promove a revisão publicada ou vincula o rascunho em edição
  await tx.content.update({
    where: { id: params.contentId },
    data:
      params.status === ContentStatus.PUBLISHED
        ? {
            status: ContentStatus.PUBLISHED,
            publishedRevisionId: params.revisionId,
            draftRevisionId: null,
            publishedAt: params.publishedAt ?? new Date('2026-01-12T12:00:00.000Z'),
          }
        : {
            status: ContentStatus.DRAFT,
            publishedRevisionId: null,
            draftRevisionId: params.revisionId,
            publishedAt: null,
          },
  });
}

export async function runDemoSeed(
  prisma: PrismaClient,
  options: { nodeEnv?: string } = {},
): Promise<DemoSeedSummary> {
  assertAllowedSeedEnvironment(options.nodeEnv);

  const topicIdByKey = new Map<GuideKey, string>(DEMO_TOPICS.map((t) => [t.key, t.id]));
  const guideIdByKey = new Map<GuideKey, string>(DEMO_GUIDES.map((g) => [g.key, g.contentId]));
  const guideRevisionIdByKey = new Map<GuideKey, string>(
    DEMO_GUIDES.map((g) => [g.key, g.revisionId]),
  );
  const conceptIdByKey = new Map<string, string>(DEMO_CONCEPTS.map((c) => [c.key, c.contentId]));

  return prisma.$transaction(async (tx) => {
    // Etapa 0: Checagem estrita de colisão de slug ANTES de qualquer alteração.
    // Se existir artigo/conteúdo real (origin != DEMO_SEED) com mesmo (kind, slug),
    // aborta integralmente sem tocar em nenhum registro.
    for (const entry of collectManifestIdentities()) {
      const existing = await tx.content.findUnique({
        where: { kind_slug: { kind: entry.kind, slug: entry.slug } },
        select: { id: true, origin: true, manifestKey: true },
      });

      if (
        existing &&
        (existing.origin !== ContentOrigin.DEMO_SEED ||
          existing.manifestKey !== entry.manifestKey ||
          existing.id !== entry.contentId)
      ) {
        throw new SeedSlugConflictError(entry.kind, entry.slug, existing.id);
      }
    }

    // 1. Autor editorial sintético de demonstração
    await tx.user.upsert({
      where: { id: DEMO_AUTHOR_ID },
      create: {
        id: DEMO_AUTHOR_ID,
        name: 'Redação Orbyze (Demo Fictício)',
        email: DEMO_AUTHOR_EMAIL,
        emailVerified: true,
        role: UserRole.EDITOR,
      },
      update: {
        name: 'Redação Orbyze (Demo Fictício)',
      },
    });

    await tx.userRoleAssignment.createMany({
      data: [
        { userId: DEMO_AUTHOR_ID, role: UserRole.MEMBER },
        { userId: DEMO_AUTHOR_ID, role: UserRole.EDITOR },
      ],
      skipDuplicates: true,
    });

    // 2. Tópicos (estudos, trabalho, desenvolvimento)
    for (const topic of DEMO_TOPICS) {
      await tx.topic.upsert({
        where: { id: topic.id },
        create: {
          id: topic.id,
          slug: topic.slug,
          name: topic.name,
          description: topic.description,
        },
        update: {
          name: topic.name,
          description: topic.description,
        },
      });
    }

    // 3. Guias (estudos, trabalho, desenvolvimento) — criados antes de conceitos/exercícios para FK
    const exerciseIdByKey = new Map<string, string>(
      DEMO_EXERCISES.map((e) => [e.key, e.contentId]),
    );
    let lessonsCount = 0;
    let workedExamplesCount = 0;
    for (const guide of DEMO_GUIDES) {
      const topicId = topicIdByKey.get(guide.key)!;
      await upsertContentWithRevision(tx, {
        contentId: guide.contentId,
        revisionId: guide.revisionId,
        kind: ContentKind.GUIDE,
        slug: guide.slug,
        topicId,
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date('2026-01-10T10:00:00.000Z'),
        manifestKey: guide.manifestKey,
        title: guide.title,
        summary: guide.summary,
        data: {
          fictionalDemo: true,
          notice: DEMO_ORIGIN_NOTICE,
          guideKey: guide.key,
          audience: guide.audience,
          prerequisite: guide.prerequisite,
          linkedConceptSlugs: [...guide.linkedConceptSlugs],
          relatedGuideSlug: guide.relatedGuideSlug,
        },
      });

      await tx.guideRevision.upsert({
        where: { revisionId: guide.revisionId },
        create: {
          revisionId: guide.revisionId,
          objective: guide.objective,
          level: guide.level,
          deliverable: guide.deliverable,
          estimatedMinutes: guide.estimatedMinutes,
        },
        update: {
          objective: guide.objective,
          level: guide.level,
          deliverable: guide.deliverable,
          estimatedMinutes: guide.estimatedMinutes,
        },
      });

      const activeLessonIds = guide.lessons.map((l) => l.id);
      await tx.lesson.deleteMany({
        where: {
          guideRevisionId: guide.revisionId,
          id: { notIn: activeLessonIds },
        },
      });

      for (const lesson of guide.lessons) {
        lessonsCount += 1;
        if (lesson.kind === 'WORKED_EXAMPLE') {
          workedExamplesCount += 1;
        }
        await tx.lesson.upsert({
          where: { id: lesson.id },
          create: {
            id: lesson.id,
            guideRevisionId: guide.revisionId,
            position: lesson.position,
            kind: lesson.kind,
            title: lesson.title,
            bodyMarkdown: lesson.bodyMarkdown,
            workedExampleJson: lesson.workedExample ?? undefined,
          },
          update: {
            position: lesson.position,
            kind: lesson.kind,
            title: lesson.title,
            bodyMarkdown: lesson.bodyMarkdown,
            workedExampleJson: lesson.workedExample ?? undefined,
          },
        });
      }
    }

    // 4. Artigos (3 públicos do Radar + 1 rascunho extra)
    for (const article of DEMO_ARTICLES) {
      const topicId = topicIdByKey.get(article.topicKey)!;
      await upsertContentWithRevision(tx, {
        contentId: article.contentId,
        revisionId: article.revisionId,
        kind: ContentKind.ARTICLE,
        slug: article.slug,
        topicId,
        status: article.status,
        publishedAt: article.publishedAt ? new Date(article.publishedAt) : null,
        manifestKey: article.manifestKey,
        title: article.title,
        summary: article.summary,
        data: {
          fictionalDemo: article.isFictional,
          notice: article.isFictional ? DEMO_ORIGIN_NOTICE : undefined,
          topicKey: article.topicKey,
          articleType: article.articleType,
          featured: article.featured,
          eventDate: article.eventDate,
          twoSentenceSynthesis: article.twoSentenceSynthesis,
          sections: article.sections,
          discussionPrompt: article.discussionPrompt,
          primaryAction: article.primaryAction,
          relatedConceptSlug: article.relatedConceptSlug,
          relatedGuideSlug: article.relatedGuideSlug,
          editorialReviewStatus: 'pending_human_review',
        },
      });

      await tx.articleRevision.upsert({
        where: { revisionId: article.revisionId },
        create: {
          revisionId: article.revisionId,
          bodyMarkdown: article.bodyMarkdown,
          sourcesJson: article.sources as unknown as Prisma.InputJsonValue,
          readingMinutes: article.readingMinutes,
          authorName: article.authorName,
          reviewedAt: article.reviewedAt ? new Date(article.reviewedAt) : null,
          isFictional: article.isFictional,
        },
        update: {
          bodyMarkdown: article.bodyMarkdown,
          sourcesJson: article.sources as unknown as Prisma.InputJsonValue,
          readingMinutes: article.readingMinutes,
          authorName: article.authorName,
          reviewedAt: article.reviewedAt ? new Date(article.reviewedAt) : null,
          isFictional: article.isFictional,
        },
      });
    }

    // 5. Conceitos (6 conceitos conectados no Atlas)
    for (const concept of DEMO_CONCEPTS) {
      const topicId = topicIdByKey.get(concept.topicKey)!;
      const nextGuideId = guideIdByKey.get(concept.nextGuideKey)!;

      await upsertContentWithRevision(tx, {
        contentId: concept.contentId,
        revisionId: concept.revisionId,
        kind: ContentKind.CONCEPT,
        slug: concept.slug,
        topicId,
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date('2026-01-10T09:00:00.000Z'),
        manifestKey: concept.manifestKey,
        title: concept.title,
        summary: concept.summary,
        data: {
          fictionalDemo: true,
          notice: DEMO_ORIGIN_NOTICE,
          conceptKey: concept.key,
          nextGuideKey: concept.nextGuideKey,
          limits: concept.limits,
          aliases: [...concept.aliases],
          relatedArticleSlugs: [...(concept.relatedArticleSlugs ?? [])],
          position: concept.position,
          ...(concept.contextInspector ? { contextInspector: concept.contextInspector } : {}),
        },
      });

      await tx.conceptRevision.upsert({
        where: { revisionId: concept.revisionId },
        create: {
          revisionId: concept.revisionId,
          definitionBeginner: concept.definitionBeginner,
          definitionPro: concept.definitionPro,
          definitionDev: concept.definitionDev,
          exampleMarkdown: concept.exampleMarkdown,
          nextGuideId,
        },
        update: {
          definitionBeginner: concept.definitionBeginner,
          definitionPro: concept.definitionPro,
          definitionDev: concept.definitionDev,
          exampleMarkdown: concept.exampleMarkdown,
          nextGuideId,
        },
      });
    }

    // Mantém apenas as arestas atuais do manifesto para os conceitos de demonstração
    const demoConceptIds = DEMO_CONCEPTS.map((c) => c.contentId);
    const activeEdgeIds = DEMO_CONCEPT_EDGES.map((e) => e.id);
    await tx.conceptEdge.deleteMany({
      where: {
        fromId: { in: demoConceptIds },
        toId: { in: demoConceptIds },
        id: { notIn: activeEdgeIds },
      },
    });

    for (const edge of DEMO_CONCEPT_EDGES) {
      const fromIdRaw = conceptIdByKey.get(edge.fromConceptKey)!;
      const toIdRaw = conceptIdByKey.get(edge.toConceptKey)!;
      const [fromId, toId] =
        edge.kind === 'RELATED' && fromIdRaw > toIdRaw
          ? [toIdRaw, fromIdRaw]
          : [fromIdRaw, toIdRaw];

      await tx.conceptEdge.upsert({
        where: { id: edge.id },
        create: {
          id: edge.id,
          fromId,
          toId,
          kind: edge.kind,
          label: edge.label,
        },
        update: {
          fromId,
          toId,
          kind: edge.kind,
          label: edge.label,
        },
      });
    }

    // 6. Exercícios (2 por guia = 6 exercícios + gabaritos privados + vínculos GuideExercise)
    for (const exercise of DEMO_EXERCISES) {
      const topicId = topicIdByKey.get(exercise.guideKey)!;
      const guideRevisionId = guideRevisionIdByKey.get(exercise.guideKey)!;

      await upsertContentWithRevision(tx, {
        contentId: exercise.contentId,
        revisionId: exercise.revisionId,
        kind: ContentKind.EXERCISE,
        slug: exercise.slug,
        topicId,
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date('2026-01-10T11:00:00.000Z'),
        manifestKey: exercise.manifestKey,
        title: exercise.title,
        summary: exercise.summary,
        data: {
          fictionalDemo: true,
          notice: DEMO_ORIGIN_NOTICE,
          guideKey: exercise.guideKey,
          exerciseKey: exercise.key,
        },
      });

      await tx.exerciseRevision.upsert({
        where: { revisionId: exercise.revisionId },
        create: {
          revisionId: exercise.revisionId,
          promptMarkdown: exercise.promptMarkdown,
          sourceExcerpt: exercise.sourceExcerpt,
          optionsJson: exercise.options,
          hintText: exercise.hintText,
          difficulty: exercise.difficulty,
        },
        update: {
          promptMarkdown: exercise.promptMarkdown,
          sourceExcerpt: exercise.sourceExcerpt,
          optionsJson: exercise.options,
          hintText: exercise.hintText,
          difficulty: exercise.difficulty,
        },
      });

      await tx.exerciseAnswerKey.upsert({
        where: { exerciseRevisionId: exercise.revisionId },
        create: {
          exerciseRevisionId: exercise.revisionId,
          correctOptionId: exercise.answerKey.correctOptionId,
          explanationMarkdown: exercise.answerKey.explanationMarkdown,
        },
        update: {
          correctOptionId: exercise.answerKey.correctOptionId,
          explanationMarkdown: exercise.answerKey.explanationMarkdown,
        },
      });

      const guideExerciseId = `gex_${exercise.guideKey}_${exercise.positionInGuide}`;
      await tx.guideExercise.upsert({
        where: { id: guideExerciseId },
        create: {
          id: guideExerciseId,
          guideRevisionId,
          exerciseContentId: exercise.contentId,
          exerciseRevisionId: exercise.revisionId,
          position: exercise.positionInGuide,
        },
        update: {
          exerciseContentId: exercise.contentId,
          exerciseRevisionId: exercise.revisionId,
          position: exercise.positionInGuide,
        },
      });
    }

    // Vincula destinationContentId das aulas de exercício agora que todos os exercícios existem
    for (const guide of DEMO_GUIDES) {
      for (const lesson of guide.lessons) {
        if (lesson.destinationExerciseKey) {
          const targetId = exerciseIdByKey.get(lesson.destinationExerciseKey) ?? null;
          if (targetId) {
            await tx.lesson.update({
              where: { id: lesson.id },
              data: { destinationContentId: targetId },
            });
          }
        }
      }
    }

    // 7. Ferramentas (4 fichas de demonstração)
    for (const tool of DEMO_TOOLS) {
      const topicId = topicIdByKey.get(tool.topicKey)!;

      await upsertContentWithRevision(tx, {
        contentId: tool.contentId,
        revisionId: tool.revisionId,
        kind: ContentKind.TOOL,
        slug: tool.slug,
        topicId,
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date('2026-01-12T09:00:00.000Z'),
        manifestKey: tool.manifestKey,
        title: tool.title,
        summary: tool.summary,
        data: {
          fictionalDemo: true,
          notice: DEMO_ORIGIN_NOTICE,
          topicKey: tool.topicKey,
        },
      });

      await tx.toolRevision.upsert({
        where: { revisionId: tool.revisionId },
        create: {
          revisionId: tool.revisionId,
          vendor: tool.vendor,
          websiteUrl: tool.websiteUrl,
          pricingModel: tool.pricingModel,
          supportsPortuguese: tool.supportsPortuguese,
          availableInBrazil: tool.availableInBrazil,
          openSource: tool.openSource,
          localExecution: tool.localExecution,
          hasApi: tool.hasApi,
          tasksJson: tool.tasks,
          limitsJson: tool.limits,
          pricingDetailsJson: tool.pricingDetails,
          lastVerifiedAt: new Date(tool.lastVerifiedAt),
          isFictional: true,
        },
        update: {
          vendor: tool.vendor,
          websiteUrl: tool.websiteUrl,
          pricingModel: tool.pricingModel,
          supportsPortuguese: tool.supportsPortuguese,
          availableInBrazil: tool.availableInBrazil,
          openSource: tool.openSource,
          localExecution: tool.localExecution,
          hasApi: tool.hasApi,
          tasksJson: tool.tasks,
          limitsJson: tool.limits,
          pricingDetailsJson: tool.pricingDetails,
          lastVerifiedAt: new Date(tool.lastVerifiedAt),
          isFictional: true,
        },
      });
    }

    return {
      topics: DEMO_TOPICS.length,
      publishedArticles: DEMO_ARTICLES.filter((a) => a.status === ContentStatus.PUBLISHED).length,
      draftArticles: DEMO_ARTICLES.filter((a) => a.status === ContentStatus.DRAFT).length,
      concepts: DEMO_CONCEPTS.length,
      conceptEdges: DEMO_CONCEPT_EDGES.length,
      guides: DEMO_GUIDES.length,
      lessons: lessonsCount,
      workedExamples: workedExamplesCount,
      exercises: DEMO_EXERCISES.length,
      guideExercises: DEMO_EXERCISES.length,
      tools: DEMO_TOOLS.length,
    };
  });
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  const prisma = new PrismaClient();
  runDemoSeed(prisma)
    .then((summary) => {
      console.log(JSON.stringify({ status: 'ok', origin: 'DEMO_SEED', summary }));
    })
    .catch((error: unknown) => {
      console.error('[db:seed] FALHA:', error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
