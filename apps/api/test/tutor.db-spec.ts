import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { ContentKind, ContentStatus, PrismaClient } from '@prisma/client';
import request from 'supertest';
import { runDemoSeed } from '../prisma/seed.js';
import { DEMO_GUIDES } from '../prisma/seed-manifest.js';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import { IndexLessonChunks } from '../src/modules/learning/application/index-lesson-chunks.use-case.js';
import { NoopTutorAiClient } from '../src/modules/learning/infrastructure/in-memory-tutor.repository.js';
import { PrismaTutorRepository } from '../src/modules/learning/infrastructure/prisma-tutor.repository.js';
import { PrismaService } from '../src/database/prisma.service.js';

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

describe('Etapa 17 — Tutor com fontes, pgvector e modo local (PostgreSQL real)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;
  let app: INestApplication;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await prisma.$connect();

    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: 'orbyze:test:tutor',
        AI_PROVIDER_ENABLED: 'false',
        TUTOR_DAILY_BUDGET_CENTS: '0',
      },
      { loadDotEnv: false },
    );

    app = await createApp({ logger: false, env, probes: NOOP_PROBES });
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    await runDemoSeed(prisma, { nodeEnv: 'test' });
  });

  it('POST /api/v1/tutor/hints funciona nos 6 exercícios sem chaves externas, sem expor gabaritos e atualiza telemetria agregada', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const addr = app.getHttpServer().address() as AddressInfo;
    expect(addr.port).toBeGreaterThan(0);

    const exerciseKeys = ['E1', 'E2', 'T1', 'T2', 'D1', 'D2'];
    for (const key of exerciseKeys) {
      const res = await request(server)
        .post('/api/v1/tutor/hints')
        .send({ exerciseId: key, level: 1 })
        .expect(200);
      expect(res.body.mode).toBe('local');
      expect(res.body.sources.length).toBeGreaterThan(0);
      expect(JSON.stringify(res.body)).not.toContain('correctOptionId');
    }

    // Nível 2 em T1 retorna a pergunta útil sem revelar a resposta
    const t1L2 = await request(server)
      .post('/api/v1/tutor/hints')
      .send({ exerciseId: 'T1', level: 2 })
      .expect(200);
    expect(t1L2.body.hint).toBe('Quem aparece na frase que menciona sexta-feira?');

    // Telemetria agregada sem armazenar perguntas
    const telemetry = await request(server).get('/api/v1/tutor/telemetry').expect(200);
    expect(telemetry.body.totalRequests).toBe(7);
    expect(telemetry.body.localCount).toBe(7);
    expect(telemetry.body.groundedCount).toBe(0);
    expect(telemetry.body.providerEnabled).toBe(false);

    // Guia arquivado retorna modo local com insufficient_evidence
    await prisma.content.update({
      where: { kind_slug: { kind: ContentKind.GUIDE, slug: 'trabalho' } },
      data: { status: ContentStatus.ARCHIVED },
    });
    const archivedRes = await request(server)
      .post('/api/v1/tutor/hints')
      .send({ exerciseId: 'T1', level: 1 })
      .expect(200);
    expect(archivedRes.body.reason).toBe('insufficient_evidence');
    expect(archivedRes.body.sources).toEqual([]);
  });

  it('IndexLessonChunks persiste checksums, ignora repetidos e troca de modelo em paralelo após validar cobertura', async () => {
    const trabalho = DEMO_GUIDES.find((g) => g.key === 'trabalho')!;
    const repo = new PrismaTutorRepository(prisma as unknown as PrismaService);

    const indexerA = new IndexLessonChunks(repo, new NoopTutorAiClient(), {
      embeddingModel: 'local-chunk-v1',
      providerEnabled: false,
    });
    const resA1 = await indexerA.execute({
      guideContentId: trabalho.contentId,
      revisionId: trabalho.revisionId,
    });
    expect(resA1.indexedCount).toBe(5);
    expect(resA1.activated).toBe(true);

    // Reexecução com mesmos trechos não reprocessa
    const resA2 = await indexerA.execute({
      guideContentId: trabalho.contentId,
      revisionId: trabalho.revisionId,
    });
    expect(resA2.indexedCount).toBe(0);
    expect(resA2.skippedCount).toBe(5);

    // Troca de modelo indexa em paralelo e desativa o anterior após cobertura
    const indexerB = new IndexLessonChunks(repo, new NoopTutorAiClient(), {
      embeddingModel: 'local-chunk-v2',
      providerEnabled: false,
    });
    const resB = await indexerB.execute({
      guideContentId: trabalho.contentId,
      revisionId: trabalho.revisionId,
    });
    expect(resB.indexedCount).toBe(5);
    expect(resB.activated).toBe(true);

    const activeV1 = await prisma.contentEmbedding.count({
      where: {
        contentRevisionId: trabalho.revisionId,
        embeddingModel: 'local-chunk-v1',
        isActive: true,
      },
    });
    const activeV2 = await prisma.contentEmbedding.count({
      where: {
        contentRevisionId: trabalho.revisionId,
        embeddingModel: 'local-chunk-v2',
        isActive: true,
      },
    });
    expect(activeV1).toBe(0);
    expect(activeV2).toBe(5);

    // Se a revisão mudar / for arquivada antes da gravação, descarta resultado antigo
    const stale = await indexerB.execute({
      guideContentId: trabalho.contentId,
      revisionId: 'rev_inexistente_antiga',
    });
    expect(stale.discardedStale).toBe(true);
  });
});
