import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { ContentKind, ContentStatus, PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { runDemoSeed } from '../prisma/seed.js';
import { DEMO_EXERCISES } from '../prisma/seed-manifest.js';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import {
  VISITOR_COOKIE_NAME,
  signVisitorToken,
} from '../src/modules/learning/infrastructure/visitor-cookie.service.js';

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
    throw new Error(`Recusando executar em banco "${dbName}" sem marcador "_test".`);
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

describe('Etapa 10 — Orbyze Academy, progresso e isolamento de gabaritos (DB real)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;
  let app: INestApplication;
  let baseUrl: string;
  let authSecret: string;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await prisma.$connect();

    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: 'orbyze:test:academy',
      },
      { loadDotEnv: false },
    );
    authSecret = env.AUTH_SECRET;
    app = await createApp({ logger: false, env, probes: NOOP_PROBES });
    await app.listen(0, '127.0.0.1');
    const addr = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    await runDemoSeed(prisma, { nodeEnv: 'test' });
  });

  it('valida exatamente 3 guias, 6 casos no piloto e sequência Radar -> Contexto -> trabalho', async () => {
    const client = createOrbyzePublicClient({ baseUrl });

    const guidesRes = await client.listPublishedGuides();
    expect(guidesRes.ok).toBe(true);
    if (!guidesRes.ok) {
      throw new Error(guidesRes.errorMessage);
    }
    expect(guidesRes.data.items).toHaveLength(3);
    expect(guidesRes.data.items.map((g) => g.slug)).toEqual([
      'estudos',
      'trabalho',
      'desenvolvimento',
    ]);

    const totalExercises = guidesRes.data.items.reduce((acc, g) => acc + g.exerciseCount, 0);
    expect(totalExercises).toBe(6);

    // Sequência Radar -> Atlas (contexto) -> Academy (trabalho)
    const articleRes = await client.getPublishedArticleBySlug('como-conferir-uma-ata-com-ia');
    expect(articleRes.ok).toBe(true);
    if (articleRes.ok) {
      expect(articleRes.data.concept?.slug).toBe('contexto');
      expect(articleRes.data.guide?.slug).toBe('trabalho');
    }

    const conceptRes = await client.getConceptBySlug('contexto');
    expect(conceptRes.ok).toBe(true);
    if (conceptRes.ok) {
      expect(conceptRes.data.nextGuide?.slug).toBe('trabalho');
    }

    const guideTrabalho = await client.getPublishedGuideBySlug('trabalho');
    expect(guideTrabalho.ok).toBe(true);
    if (guideTrabalho.ok) {
      expect(guideTrabalho.data.lessons).toHaveLength(5);
      expect(guideTrabalho.data.exercises).toHaveLength(2);
      expect(guideTrabalho.data.concepts.some((c) => c.slug === 'contexto')).toBe(true);
    }

    // Rascunho ou slug desconhecido retorna 404
    const notFoundRes = await request(app.getHttpServer()).get('/api/v1/guides/inexistente');
    expect(notFoundRes.status).toBe(404);
  });

  it('T1 e T2 com Labs conectado: 0 de 2 -> concluir caso 2 primeiro (50%, Continuar -> caso 1) -> duplicar caso 2 (continua 1) -> concluir caso 1 (2 de 2 + explicações + guia relacionado)', async () => {
    const t2 = DEMO_EXERCISES.find((e) => e.key === 'trabalho:2')!;
    const t1 = DEMO_EXERCISES.find((e) => e.key === 'trabalho:1')!;

    // 1. Visitante novo: GET /api/v1/me/progress retorna 0 de 2
    const initialRes = await request(app.getHttpServer()).get('/api/v1/me/progress').expect(200);
    const initialTrabalho = initialRes.body.guides.find(
      (g: { guideSlug: string }) => g.guideSlug === 'trabalho',
    );
    expect(initialTrabalho.completedCount).toBe(0);
    expect(initialTrabalho.totalCount).toBe(2);
    expect(initialTrabalho.percent).toBe(0);

    // 2. Visitante conclui caso 2 primeiro pelo endpoint real do Labs
    const startRes = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t2.slug}/start`)
      .expect(200);
    const setCookieHeader = startRes.headers['set-cookie'] as string[] | undefined;
    const visitorCookie = setCookieHeader?.find((c) => c.startsWith(`${VISITOR_COOKIE_NAME}=`));
    expect(visitorCookie).toBeTruthy();
    const cookiePair = visitorCookie!.split(';')[0]!;

    await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t2.slug}/attempts`)
      .set('Cookie', cookiePair)
      .set('Idempotency-Key', 'idem-academy-t1-case2-a')
      .send({ revisionId: t2.revisionId, optionId: t2.answerKey.correctOptionId })
      .expect(201);

    const midRes = await request(app.getHttpServer())
      .get('/api/v1/me/progress')
      .set('Cookie', cookiePair)
      .expect(200);
    const midTrabalho = midRes.body.guides.find(
      (g: { guideSlug: string }) => g.guideSlug === 'trabalho',
    );
    expect(midTrabalho.completedCount).toBe(1);
    expect(midTrabalho.percent).toBe(50);
    expect(midTrabalho.ctaLabel).toBe('Continuar');
    expect(midTrabalho.nextExercise.slug).toBe(t1.slug);

    // 3. T2: segunda resposta à mesma questão (caso 2) -> total continua 1
    await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t2.slug}/attempts`)
      .set('Cookie', cookiePair)
      .set('Idempotency-Key', 'idem-academy-t2-case2-b')
      .send({ revisionId: t2.revisionId, optionId: 'opt_redator' })
      .expect(201);

    const dupRes = await request(app.getHttpServer())
      .get('/api/v1/me/progress')
      .set('Cookie', cookiePair)
      .expect(200);
    const dupTrabalho = dupRes.body.guides.find(
      (g: { guideSlug: string }) => g.guideSlug === 'trabalho',
    );
    expect(dupTrabalho.completedCount).toBe(1);

    // 4. Conclui o caso 1 -> 2 de 2 (100%), explicações e sugestão de guia relacionado
    await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t1.slug}/attempts`)
      .set('Cookie', cookiePair)
      .set('Idempotency-Key', 'idem-academy-t2-case1-a')
      .send({ revisionId: t1.revisionId, optionId: t1.answerKey.correctOptionId })
      .expect(201);

    const doneRes = await request(app.getHttpServer())
      .get('/api/v1/me/progress')
      .set('Cookie', cookiePair)
      .expect(200);
    const doneTrabalho = doneRes.body.guides.find(
      (g: { guideSlug: string }) => g.guideSlug === 'trabalho',
    );
    expect(doneTrabalho.completedCount).toBe(2);
    expect(doneTrabalho.percent).toBe(100);
    expect(doneTrabalho.ctaLabel).toBe('Revisar');
    expect(doneTrabalho.nextExercise).toBeNull();
    expect(doneTrabalho.completedExplanations).toHaveLength(2);
    expect(doneTrabalho.relatedGuide?.slug).toBe('desenvolvimento');
  });

  it('T3: marca sentinela inserida na justificativa privada está ausente de todas as respostas JSON públicas antes do envio', async () => {
    const sentinel = 'SENTINELA_PRIVADA_ETAPA_10_NAO_EXPOR';
    const e1 = DEMO_EXERCISES.find((e) => e.key === 'estudos:1')!;

    await prisma.exerciseAnswerKey.update({
      where: { exerciseRevisionId: e1.revisionId },
      data: {
        explanationMarkdown: `${e1.answerKey.explanationMarkdown} [${sentinel}]`,
      },
    });

    const [guidesRes, guideEstudosRes, progressRes, exercisesRes] = await Promise.all([
      request(app.getHttpServer()).get('/api/v1/guides').expect(200),
      request(app.getHttpServer()).get('/api/v1/guides/estudos').expect(200),
      request(app.getHttpServer()).get('/api/v1/me/progress').expect(200),
      request(app.getHttpServer()).get('/api/v1/exercises').expect(200),
    ]);

    expect(JSON.stringify(guidesRes.body)).not.toContain(sentinel);
    expect(JSON.stringify(guideEstudosRes.body)).not.toContain(sentinel);
    expect(JSON.stringify(progressRes.body)).not.toContain(sentinel);
    expect(JSON.stringify(exercisesRes.body)).not.toContain(sentinel);

    // Confirma também que um cookie inválido/desconhecido não vaza nada
    const fakeSigned = signVisitorToken('0123456789abcdef0123456789abcdef', authSecret);
    const anonProgress = await request(app.getHttpServer())
      .get('/api/v1/me/progress')
      .set('Cookie', `${VISITOR_COOKIE_NAME}=${encodeURIComponent(fakeSigned)}`)
      .expect(200);
    expect(JSON.stringify(anonProgress.body)).not.toContain(sentinel);

    // Confirma que guia arquivado retorna 404
    await prisma.content.update({
      where: { kind_slug: { kind: ContentKind.GUIDE, slug: 'estudos' } },
      data: { status: ContentStatus.ARCHIVED },
    });
    await request(app.getHttpServer()).get('/api/v1/guides/estudos').expect(404);
  });
});
