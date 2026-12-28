import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import {
  ActorKind,
  ConceptEdgeKind,
  ContentKind,
  ContentOrigin,
  ContentStatus,
  PrismaClient,
  UserRole,
} from '@prisma/client';
import request from 'supertest';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { SeedEnvironmentError, SeedSlugConflictError, runDemoSeed } from '../prisma/seed.js';
import {
  DEMO_ARTICLES,
  DEMO_CONCEPTS,
  DEMO_EXERCISES,
  DEMO_GUIDES,
  DEMO_TOOLS,
} from '../prisma/seed-manifest.js';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import {
  PUBLIC_EXERCISE_REVISION_SELECT,
  promoteContentRevision,
} from '../src/modules/editorial/infrastructure/content-revision.service.js';

const NOOP_PROBES: HealthProbes = {
  async checkDatabase() {
    return true;
  },
  async checkQueue() {
    return true;
  },
  async readDatabaseProbe() {
    return { reachable: true, serverTimeUtc: new Date().toISOString() };
  },
  async enqueueJob(queueName) {
    return { jobId: 'db-test-job', queue: queueName };
  },
};

function resolveTestDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim() || process.env.TEST_DATABASE_URL?.trim();
  if (!url) {
    throw new Error('Defina DATABASE_URL (com sufixo _test) para executar os testes de banco.');
  }
  const dbName = new URL(url).pathname.replace(/^\/+/, '');
  if (!dbName.endsWith('_test') && !dbName.includes('_test_')) {
    throw new Error(
      `Recusando executar testes destrutivos no banco "${dbName}" sem marcador "_test".`,
    );
  }
  return url;
}

async function truncateAllTables(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "reports",
      "comments",
      "user_progress",
      "favorites",
      "attempts",
      "content_embeddings",
      "tool_revisions",
      "guide_exercises",
      "exercise_answer_keys",
      "exercise_revisions",
      "lessons",
      "guide_revisions",
      "concept_edges",
      "concept_revisions",
      "article_revisions",
      "contents",
      "content_revisions",
      "topics",
      "visitor_imports",
      "actors",
      "verifications",
      "accounts",
      "sessions",
      "users"
    RESTART IDENTITY CASCADE;
  `);
}

describe('Etapa 04 — PostgreSQL + Prisma, restrições SQL, seed e listagem Radar', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient({
      datasources: { db: { url: databaseUrl } },
    });
    await prisma.$connect();
  });

  afterAll(async () => {
    await truncateAllTables(prisma);
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
  });

  it('T1: executa o seed duas vezes, valida contagens exatas e expõe apenas os 3 artigos publicados via GET /api/v1/articles', async () => {
    const first = await runDemoSeed(prisma, { nodeEnv: 'test' });
    const second = await runDemoSeed(prisma, { nodeEnv: 'test' });

    expect(first).toEqual(second);
    expect(second).toMatchObject({
      topics: 3,
      publishedArticles: 3,
      draftArticles: 1,
      concepts: 6,
      guides: 3,
      workedExamples: 3,
      exercises: 6,
      tools: 4,
    });

    const [
      pubArticles,
      draftArticles,
      concepts,
      guides,
      exercises,
      tools,
      workedExamples,
      guideLinks,
    ] = await Promise.all([
      prisma.content.count({
        where: {
          kind: ContentKind.ARTICLE,
          status: ContentStatus.PUBLISHED,
          origin: ContentOrigin.DEMO_SEED,
        },
      }),
      prisma.content.count({
        where: {
          kind: ContentKind.ARTICLE,
          status: ContentStatus.DRAFT,
          origin: ContentOrigin.DEMO_SEED,
        },
      }),
      prisma.content.count({ where: { kind: ContentKind.CONCEPT } }),
      prisma.content.count({ where: { kind: ContentKind.GUIDE } }),
      prisma.content.count({ where: { kind: ContentKind.EXERCISE } }),
      prisma.content.count({ where: { kind: ContentKind.TOOL } }),
      prisma.lesson.count({ where: { kind: 'WORKED_EXAMPLE' } }),
      prisma.guideExercise.count(),
    ]);

    expect(pubArticles).toBe(3);
    expect(draftArticles).toBe(1);
    expect(concepts).toBe(6);
    expect(guides).toBe(3);
    expect(exercises).toBe(6);
    expect(tools).toBe(4);
    expect(workedExamples).toBe(3);
    expect(guideLinks).toBe(6);

    // Conecta a API NestJS real ao PostgreSQL (sem articleReader mockado!)
    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: 'orbyze:test:db-t1',
      },
      { loadDotEnv: false },
    );
    const app: INestApplication = await createApp({
      logger: false,
      env,
      probes: NOOP_PROBES,
    });
    await app.listen(0, '127.0.0.1');

    try {
      const address = app.getHttpServer().address() as AddressInfo;
      const client = createOrbyzePublicClient({
        baseUrl: `http://127.0.0.1:${address.port}`,
      });

      const allRes = await client.listPublishedArticles({ limit: 10 });
      expect(allRes.ok).toBe(true);
      if (!allRes.ok) {
        throw new Error(allRes.errorMessage);
      }

      expect(allRes.data.items).toHaveLength(3);
      expect(allRes.data.nextCursor).toBeNull();
      expect(allRes.data.items.map((item) => item.slug)).toEqual([
        'como-conferir-uma-ata-com-ia',
        'o-que-muda-com-busca-por-fontes',
        'quando-consultar-um-manual-com-rag',
      ]);
      expect(
        allRes.data.items.some((item) => item.slug === 'rascunho-demo-checklist-modelos-locais'),
      ).toBe(false);

      // Paginação por cursor contra PostgreSQL real com limit=1
      const page1 = await request(app.getHttpServer()).get('/api/v1/articles?limit=1').expect(200);
      expect(page1.body.items[0].slug).toBe('como-conferir-uma-ata-com-ia');
      expect(page1.body.nextCursor).toBeTruthy();

      const page2 = await request(app.getHttpServer())
        .get(`/api/v1/articles?limit=1&cursor=${encodeURIComponent(page1.body.nextCursor)}`)
        .expect(200);
      expect(page2.body.items[0].slug).toBe('o-que-muda-com-busca-por-fontes');

      const page3 = await request(app.getHttpServer())
        .get(`/api/v1/articles?limit=1&cursor=${encodeURIComponent(page2.body.nextCursor)}`)
        .expect(200);
      expect(page3.body.items[0].slug).toBe('quando-consultar-um-manual-com-rag');
      expect(page3.body.nextCursor).toBeNull();

      // Filtro por tema contra PostgreSQL real
      const byTopic = await client.listPublishedArticles({ topic: 'trabalho' });
      expect(byTopic.ok).toBe(true);
      if (byTopic.ok) {
        expect(byTopic.data.items).toHaveLength(1);
        expect(byTopic.data.items[0]?.slug).toBe('como-conferir-uma-ata-com-ia');
      }

      // Filtro por tipo e detalhe do Radar contra PostgreSQL real (Etapa 08)
      const byGuideType = await client.listPublishedArticles({ type: 'editorial_guide' });
      expect(byGuideType.ok).toBe(true);
      if (byGuideType.ok) {
        expect(byGuideType.data.items).toHaveLength(1);
        expect(byGuideType.data.items[0]?.slug).toBe('quando-consultar-um-manual-com-rag');
      }

      const byAnalysisType = await client.listPublishedArticles({ type: 'analysis' });
      expect(byAnalysisType.ok).toBe(true);
      if (byAnalysisType.ok) {
        expect(byAnalysisType.data.items).toHaveLength(2);
      }

      const byNewsType = await client.listPublishedArticles({ type: 'news' });
      expect(byNewsType.ok).toBe(true);
      if (byNewsType.ok) {
        expect(byNewsType.data.items).toHaveLength(0);
      }

      const detailRes = await client.getPublishedArticleBySlug('como-conferir-uma-ata-com-ia');
      expect(detailRes.ok).toBe(true);
      if (detailRes.ok) {
        expect(detailRes.data.sections.context.length).toBeGreaterThan(20);
        expect(detailRes.data.sources.length).toBeGreaterThan(0);
        expect(detailRes.data.concept?.slug).toBeTruthy();
        expect(detailRes.data.guide?.slug).toBeTruthy();
        expect(detailRes.data.reviewedAt).toBeNull();
      }

      const reviewedDetailRes = await client.getPublishedArticleBySlug(
        'o-que-muda-com-busca-por-fontes',
      );
      expect(reviewedDetailRes.ok).toBe(true);
      if (reviewedDetailRes.ok) {
        expect(reviewedDetailRes.data.reviewedAt).toBeTruthy();
      }

      const draftDetailRes = await client.getPublishedArticleBySlug(
        'rascunho-demo-checklist-modelos-locais',
      );
      expect(draftDetailRes.ok).toBe(false);
      if (!draftDetailRes.ok) {
        expect(draftDetailRes.httpStatus).toBe(404);
      }
    } finally {
      await app.close();
    }
  });

  it('T2: tentativa criada na revisão 1 preserva resposta e explicação originais após publicar revisão 2 com novas opções', async () => {
    await runDemoSeed(prisma, { nodeEnv: 'test' });

    const targetExercise = DEMO_EXERCISES.find((e) => e.key === 'trabalho:1')!;

    // 1. Cria ator visitante e registra tentativa na revisão 1
    const visitorActor = await prisma.actor.create({
      data: {
        id: 'act_visitor_t2',
        kind: ActorKind.VISITOR,
        visitorTokenHash: 'sha256_visitor_token_t2',
      },
    });

    const rev1AnswerKey = await prisma.exerciseAnswerKey.findUniqueOrThrow({
      where: { exerciseRevisionId: targetExercise.revisionId },
    });

    const attempt = await prisma.attempt.create({
      data: {
        id: 'att_t2_rev1',
        actorId: visitorActor.id,
        exerciseContentId: targetExercise.contentId,
        exerciseRevisionId: targetExercise.revisionId,
        idempotencyKey: 'idem-t2-001',
        selectedOptionId: rev1AnswerKey.correctOptionId,
        isCorrect: true,
        feedbackSnapshot: rev1AnswerKey.explanationMarkdown,
      },
    });

    // 2. Cria revisão 2 do mesmo exercício com opções e explicação completamente diferentes
    const rev2Id = 'rev_exe_trabalho_1_v2';
    await prisma.contentRevision.create({
      data: {
        id: rev2Id,
        contentId: targetExercise.contentId,
        number: 2,
        title: 'A IA inventou um prazo? (Revisão 2)',
        summary: 'Versão revisada com 3 alternativas.',
        data: { version: 2 },
      },
    });

    await prisma.exerciseRevision.create({
      data: {
        revisionId: rev2Id,
        promptMarkdown: 'Qual campo da ata precisa de validação imediata na revisão 2?',
        sourceExcerpt: 'Nova ata v2.',
        optionsJson: [
          { id: 'opt_v2_a', label: 'Apenas o assunto' },
          { id: 'opt_v2_b', label: 'Responsável e prazo associados à tarefa' },
          { id: 'opt_v2_c', label: 'Nenhum campo' },
        ],
        hintText: 'Pense nos dois dados críticos de uma ação.',
        difficulty: 'iniciante',
      },
    });

    await prisma.exerciseAnswerKey.create({
      data: {
        exerciseRevisionId: rev2Id,
        correctOptionId: 'opt_v2_b',
        explanationMarkdown: 'Explicação exclusiva da revisão 2.',
      },
    });

    // 3. Promove revisão 2 em transação única
    const promoted = await promoteContentRevision(prisma, {
      contentId: targetExercise.contentId,
      revisionId: rev2Id,
    });
    expect(promoted.publishedRevisionId).toBe(rev2Id);

    // 4. Verifica que a tentativa original preserva revisão 1, resposta e explicação originais
    const reloadedAttempt = await prisma.attempt.findUniqueOrThrow({
      where: { id: attempt.id },
      include: {
        exerciseRevision: {
          include: {
            revision: true,
            answerKey: true,
          },
        },
      },
    });

    expect(reloadedAttempt.exerciseRevisionId).toBe(targetExercise.revisionId);
    expect(reloadedAttempt.exerciseRevision.revision.number).toBe(1);
    expect(reloadedAttempt.selectedOptionId).toBe('opt_nao');
    expect(reloadedAttempt.feedbackSnapshot).toContain('revisão do orçamento feita por Caio');
    expect(reloadedAttempt.exerciseRevision.answerKey?.correctOptionId).toBe('opt_nao');
    expect(reloadedAttempt.exerciseRevision.answerKey?.explanationMarkdown).toBe(
      rev1AnswerKey.explanationMarkdown,
    );
    expect(reloadedAttempt.exerciseRevision.answerKey?.explanationMarkdown).not.toContain(
      'revisão 2',
    );

    // 5. Verifica que não há exclusão em cascata do histórico de aprendizagem
    await expect(
      prisma.exerciseRevision.delete({ where: { revisionId: targetExercise.revisionId } }),
    ).rejects.toThrow();
    await expect(prisma.actor.delete({ where: { id: visitorActor.id } })).rejects.toThrow();

    // 6. Projeção pública segura nunca vaza answerKey (nem em relação aninhada)
    const publicExercise = await prisma.exerciseRevision.findUniqueOrThrow({
      where: { revisionId: rev2Id },
      select: PUBLIC_EXERCISE_REVISION_SELECT,
    });
    expect('answerKey' in publicExercise).toBe(false);
    expect(JSON.stringify(publicExercise)).not.toContain('correctOptionId');
    expect(JSON.stringify(publicExercise)).not.toContain('explanationMarkdown');
    expect(JSON.stringify(publicExercise)).not.toContain('Explicação exclusiva da revisão 2');
  });

  it('T3: bloqueia referência cruzada (conteúdo A -> revisão de B) e posição duplicada ou <= 0 em GuideExercise sem gravação parcial', async () => {
    await runDemoSeed(prisma, { nodeEnv: 'test' });

    const articleA = DEMO_ARTICLES[0]!;
    const articleB = DEMO_ARTICLES[1]!;

    // Cria uma revisão 2 exclusiva de B (ainda não referenciada em B) para provar
    // que a FK composta (id, published_revision_id) -> (content_id, id) bloqueia A -> revisão de B
    const foreignRevisionOfB = 'rev_art_b_foreign_v2';
    await prisma.contentRevision.create({
      data: {
        id: foreignRevisionOfB,
        contentId: articleB.contentId,
        number: 2,
        title: 'Revisão 2 pertencente exclusivamente ao artigo B',
      },
    });

    // Força no SQL conteúdo A apontando para revisão pertencente a conteúdo B
    await expect(
      prisma.$executeRaw`
        UPDATE "contents"
        SET "published_revision_id" = ${foreignRevisionOfB}
        WHERE "id" = ${articleA.contentId}
      `,
    ).rejects.toThrow(/contents_published_revision_belongs_fkey/);

    // Força draft_revision_id cruzado também
    await expect(
      prisma.$executeRaw`
        UPDATE "contents"
        SET "draft_revision_id" = ${foreignRevisionOfB}
        WHERE "id" = ${articleA.contentId}
      `,
    ).rejects.toThrow(/contents_draft_revision_belongs_fkey/);

    // Confirma que conteúdo A manteve sua revisão original intacta (sem publicação parcial)
    const afterAttempt = await prisma.content.findUniqueOrThrow({
      where: { id: articleA.contentId },
      select: { publishedRevisionId: true, draftRevisionId: true },
    });
    expect(afterAttempt.publishedRevisionId).toBe(articleA.revisionId);
    expect(afterAttempt.draftRevisionId).toBeNull();

    // Tenta inserir a mesma posição (1) duas vezes na mesma trilha (GuideExercise)
    const guideEstudos = DEMO_GUIDES.find((g) => g.key === 'estudos')!;
    const extraExercise = DEMO_EXERCISES.find((e) => e.key === 'trabalho:1')!;

    await expect(
      prisma.guideExercise.create({
        data: {
          id: 'gex_dup_pos',
          guideRevisionId: guideEstudos.revisionId,
          exerciseContentId: extraExercise.contentId,
          exerciseRevisionId: extraExercise.revisionId,
          position: 1,
        },
      }),
    ).rejects.toThrow();

    // Tenta inserir posição <= 0 (CHECK position > 0)
    await expect(
      prisma.guideExercise.create({
        data: {
          id: 'gex_zero_pos',
          guideRevisionId: guideEstudos.revisionId,
          exerciseContentId: extraExercise.contentId,
          exerciseRevisionId: extraExercise.revisionId,
          position: 0,
        },
      }),
    ).rejects.toThrow(/guide_exercises_position_positive_check/);

    // Contagem de links na trilha permanece exatamente 2 (nenhuma gravação parcial)
    const linkCount = await prisma.guideExercise.count({
      where: { guideRevisionId: guideEstudos.revisionId },
    });
    expect(linkCount).toBe(2);
  });

  it('valida todas as demais restrições de integridade (Content, ConceptEdge, Actor, VisitorImport, Attempt, Favorite e pgvector sem dimensão fixa)', async () => {
    await runDemoSeed(prisma, { nodeEnv: 'test' });

    const conceptA = DEMO_CONCEPTS[0]!;
    const guideEstudos = DEMO_GUIDES[0]!;
    const exercise1 = DEMO_EXERCISES[0]!;
    const exercise2 = DEMO_EXERCISES[1]!;

    // 1. Content UNIQUE(kind, slug)
    await expect(
      prisma.content.create({
        data: {
          id: 'cnt_dup_slug',
          kind: ContentKind.ARTICLE,
          slug: DEMO_ARTICLES[0]!.slug,
          status: ContentStatus.DRAFT,
        },
      }),
    ).rejects.toThrow();

    // 2. ContentRevision UNIQUE(contentId, number)
    await expect(
      prisma.contentRevision.create({
        data: {
          id: 'rev_dup_num',
          contentId: DEMO_ARTICLES[0]!.contentId,
          number: 1,
          title: 'Duplicada',
        },
      }),
    ).rejects.toThrow();

    // 3. ConceptEdge CHECK(fromId <> toId) e UNIQUE(fromId, toId, kind)
    await expect(
      prisma.conceptEdge.create({
        data: {
          id: 'edg_self_loop',
          fromId: conceptA.contentId,
          toId: conceptA.contentId,
          kind: ConceptEdgeKind.RELATED,
        },
      }),
    ).rejects.toThrow(/concept_edges_no_self_loop_check/);

    await expect(
      prisma.conceptEdge.create({
        data: {
          id: 'edg_dup_existing',
          fromId: DEMO_CONCEPTS.find((c) => c.key === 'tokens')!.contentId,
          toId: DEMO_CONCEPTS.find((c) => c.key === 'contexto')!.contentId,
          kind: ConceptEdgeKind.PREREQUISITE,
        },
      }),
    ).rejects.toThrow();

    // 4. Actor single-origin CHECK (nem duas origens nem zero origens)
    const user = await prisma.user.create({
      data: {
        id: 'usr_test_member',
        name: 'Usuária Teste',
        email: 'membro@exemplo.orbyze.invalid',
        role: UserRole.MEMBER,
      },
    });

    await expect(
      prisma.actor.create({
        data: {
          id: 'act_invalid_both',
          kind: ActorKind.ACCOUNT,
          userId: user.id,
          visitorTokenHash: 'hash_conflitante',
        },
      }),
    ).rejects.toThrow(/actors_single_origin_check/);

    await expect(
      prisma.actor.create({
        data: {
          id: 'act_invalid_none',
          kind: ActorKind.VISITOR,
        },
      }),
    ).rejects.toThrow(/actors_single_origin_check/);

    const accountActor = await prisma.actor.create({
      data: { id: 'act_acc_1', kind: ActorKind.ACCOUNT, userId: user.id },
    });
    const visitorActor = await prisma.actor.create({
      data: {
        id: 'act_vis_1',
        kind: ActorKind.VISITOR,
        visitorTokenHash: 'hash_vis_1',
      },
    });

    // 5. VisitorImport: origem única e source <> target, preservando histórico original
    await expect(
      prisma.visitorImport.create({
        data: {
          id: 'imp_self',
          sourceActorId: visitorActor.id,
          targetActorId: visitorActor.id,
          confirmedAt: new Date(),
        },
      }),
    ).rejects.toThrow(/visitor_imports_distinct_actors_check/);

    await prisma.attempt.create({
      data: {
        id: 'att_vis_history',
        actorId: visitorActor.id,
        exerciseContentId: exercise1.contentId,
        exerciseRevisionId: exercise1.revisionId,
        idempotencyKey: 'idem-vis-1',
        selectedOptionId: 'opt_inventado',
        isCorrect: true,
        feedbackSnapshot: 'OK',
      },
    });

    await prisma.visitorImport.create({
      data: {
        id: 'imp_ok_1',
        sourceActorId: visitorActor.id,
        targetActorId: accountActor.id,
        confirmedAt: new Date(),
      },
    });

    // Reimportar mesma origem é bloqueado por UNIQUE(source_actor_id)
    await expect(
      prisma.visitorImport.create({
        data: {
          id: 'imp_dup_source',
          sourceActorId: visitorActor.id,
          targetActorId: accountActor.id,
          confirmedAt: new Date(),
        },
      }),
    ).rejects.toThrow();

    // Histórico original permanece intacto após importação
    expect(await prisma.attempt.count({ where: { actorId: visitorActor.id } })).toBe(1);

    // 6. Attempt UNIQUE(actorId, idempotencyKey) e FK composta de pertencimento
    await expect(
      prisma.attempt.create({
        data: {
          id: 'att_dup_idem',
          actorId: visitorActor.id,
          exerciseContentId: exercise1.contentId,
          exerciseRevisionId: exercise1.revisionId,
          idempotencyKey: 'idem-vis-1',
          selectedOptionId: 'opt_inventado',
          isCorrect: true,
          feedbackSnapshot: 'Dup',
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.attempt.create({
        data: {
          id: 'att_wrong_content',
          actorId: accountActor.id,
          exerciseContentId: exercise1.contentId,
          exerciseRevisionId: exercise2.revisionId,
          idempotencyKey: 'idem-wrong-rev',
          selectedOptionId: 'opt_a',
          isCorrect: false,
          feedbackSnapshot: 'Erro',
        },
      }),
    ).rejects.toThrow(/attempts_exercise_revision_belongs_fkey/);

    // 7. Favorite UNIQUE(userId, guideId)
    await prisma.favorite.create({
      data: { id: 'fav_1', userId: user.id, guideId: guideEstudos.contentId },
    });
    await expect(
      prisma.favorite.create({
        data: { id: 'fav_2', userId: user.id, guideId: guideEstudos.contentId },
      }),
    ).rejects.toThrow();

    // 8. pgvector sem fixar modelo/dimensão (insere 3D e 5D na mesma tabela)
    const revId = DEMO_TOOLS[0]!.revisionId;
    await prisma.$executeRaw`
      INSERT INTO "content_embeddings" ("id", "content_revision_id", "chunk_index", "chunk_text", "embedding_model", "dimensions", "embedding")
      VALUES ('emb_dim3', ${revId}, 0, 'Trecho modelo A', 'local-model-a', 3, '[0.1, 0.2, 0.3]'::vector)
    `;
    await prisma.$executeRaw`
      INSERT INTO "content_embeddings" ("id", "content_revision_id", "chunk_index", "chunk_text", "embedding_model", "dimensions", "embedding")
      VALUES ('emb_dim5', ${revId}, 0, 'Trecho modelo B', 'external-model-b', 5, '[0.1, 0.2, 0.3, 0.4, 0.5]'::vector)
    `;
    expect(await prisma.contentEmbedding.count()).toBe(2);
  });

  it('bloqueia seed em produção e aborta sem alterações quando há conflito de slug com artigo real', async () => {
    await expect(runDemoSeed(prisma, { nodeEnv: 'production' })).rejects.toBeInstanceOf(
      SeedEnvironmentError,
    );

    // Insere artigo real (origin = EDITORIAL) com o mesmo slug de um artigo do manifesto demo
    const conflictingSlug = DEMO_ARTICLES[0]!.slug;
    await prisma.content.create({
      data: {
        id: 'cnt_real_editorial_01',
        kind: ContentKind.ARTICLE,
        slug: conflictingSlug,
        status: ContentStatus.DRAFT,
        origin: ContentOrigin.EDITORIAL,
      },
    });

    await expect(runDemoSeed(prisma, { nodeEnv: 'test' })).rejects.toBeInstanceOf(
      SeedSlugConflictError,
    );

    // Nenhum outro registro do manifesto foi gravado e o artigo real permanece intacto
    const totalContents = await prisma.content.count();
    expect(totalContents).toBe(1);
    const realArticle = await prisma.content.findUniqueOrThrow({
      where: { id: 'cnt_real_editorial_01' },
    });
    expect(realArticle.origin).toBe(ContentOrigin.EDITORIAL);
    expect(realArticle.slug).toBe(conflictingSlug);
  });
});
