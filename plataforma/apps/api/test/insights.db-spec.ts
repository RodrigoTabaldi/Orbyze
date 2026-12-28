import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ActorKind, PrismaClient } from '@prisma/client';
import request from 'supertest';
import { runDemoSeed } from '../prisma/seed.js';
import { DEMO_EXERCISES, DEMO_GUIDES } from '../prisma/seed-manifest.js';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import { PrismaMetricsService } from '../src/modules/metrics/infrastructure/prisma-metrics.service.js';

const url = process.env.DATABASE_URL ?? '';
if (!new URL(url).pathname.includes('_test_') && !new URL(url).pathname.endsWith('_test'))
  throw new Error('Banco de teste obrigatório');

describe('Insights com PostgreSQL', () => {
  let prisma: PrismaClient;
  let app: INestApplication;
  let service: PrismaMetricsService;
  const exercise = DEMO_EXERCISES[0]!;
  const guide = DEMO_GUIDES[0]!;
  const now = new Date();
  const attemptedAt = new Date(now.getTime() - 3600_000);
  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url } } });
    await runDemoSeed(prisma, { nodeEnv: 'test' });
    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: url,
        REDIS_URL: 'redis://127.0.0.1:6379/0',
        AUTH_SECRET: 'test_only_insights_secret_with_more_than_32_characters',
      },
      { loadDotEnv: false },
    );
    app = await createApp({
      logger: false,
      env,
      sessionResolver: {
        async resolveFromHeaders(headers) {
          const role = headers['x-test-role'];
          return role === 'admin' || role === 'member'
            ? {
                id: 'session',
                displayName: 'Teste',
                email: 'teste@example.test',
                emailVerified: true,
                roles: [role],
              }
            : null;
        },
      },
    });
    await app.init();
    service = app.get(PrismaMetricsService);
    await prisma.actor.createMany({
      data: Array.from({ length: 10 }, (_, i) => ({
        id: `metric_actor_${i}`,
        kind: ActorKind.VISITOR,
        visitorTokenHash: `metric-hash-${i}`,
      })),
    });
    await prisma.attempt.createMany({
      data: Array.from({ length: 9 }, (_, i) => ({
        id: `metric_attempt_${i}`,
        actorId: `metric_actor_${i}`,
        exerciseContentId: exercise.contentId,
        exerciseRevisionId: exercise.revisionId,
        idempotencyKey: `key-${i}`,
        selectedOptionId: 'opt_8h',
        isCorrect: true,
        feedbackSnapshot: 'ok',
        createdAt: attemptedAt,
      })),
    });
  });
  afterAll(async () => {
    await app?.close();
    await prisma?.$disconnect();
  });
  it('não devolve grupo de nove nem revela total global; reconstrói tentativas sem evento', async () => {
    const result = await request(app.getHttpServer()).get('/api/v1/insights').expect(200);
    expect(result.body.topics).toEqual([]);
    expect(result.body.total).toBeUndefined();
    const fixed = await service.publicReport(now);
    expect(fixed.topics).toEqual([]);
  });
  it('mostra dez e volta a suprimir após importação de identidade', async () => {
    await prisma.attempt.create({
      data: {
        id: 'metric_attempt_9',
        actorId: 'metric_actor_9',
        exerciseContentId: exercise.contentId,
        exerciseRevisionId: exercise.revisionId,
        idempotencyKey: 'key-9',
        selectedOptionId: 'opt_8h',
        isCorrect: true,
        feedbackSnapshot: 'ok',
        createdAt: attemptedAt,
      },
    });
    const visible = await service.publicReport(now);
    expect(visible.topics).toHaveLength(1);
    expect(visible.topics[0]!.people).toBe(10);
    const query = readFileSync(
      path.resolve(process.cwd(), '../../../projeto/produto/consultas-metricas.sql'),
      'utf8',
    ).replaceAll(":'as_of'::timestamptz", `'${now.toISOString()}'::timestamptz`);
    const sql = await prisma.$queryRawUnsafe<{ tema: string; pessoas: bigint }[]>(query);
    expect(sql.map((row) => ({ name: row.tema, people: Number(row.pessoas) }))).toEqual(
      visible.topics,
    );
    await prisma.visitorImport.create({
      data: {
        id: 'metric_import',
        sourceActorId: 'metric_actor_9',
        targetActorId: 'metric_actor_0',
        confirmedAt: now,
      },
    });
    expect((await service.publicReport(now)).topics).toEqual([]);
  });
  it('protege o painel e devolve denominadores nulos sem inícios', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/insights').expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/admin/insights')
      .set('x-test-role', 'member')
      .expect(403);
    const result = await request(app.getHttpServer())
      .get('/api/v1/admin/insights')
      .set('x-test-role', 'admin')
      .expect(200);
    expect(result.headers['cache-control']).toContain('no-store');
    expect(result.body.weekly).toHaveLength(4);
    expect(result.body.rates.completion).toEqual({ numerator: 0, denominator: 0, rate: null });
  });
  it('classificação de teste é aplicada antes da agregação', async () => {
    await prisma.visitorImport.delete({ where: { id: 'metric_import' } });
    expect((await service.publicReport(now)).topics[0]?.people).toBe(10);
    await prisma.$executeRaw`INSERT INTO metrics_actor_exclusions (actor_id, reason) VALUES ('metric_actor_1', 'test')`;
    const result = await service.publicReport(now);
    expect(result.topics).toEqual([]);
    expect(guide.contentId).toBeTruthy();
  });
  it('reconcilia 60/100, 28/40 e 12/48 no JSON privado com tentativas reais', async () => {
    const fixedNow = new Date();
    const time = (hours: number) => new Date(fixedNow.getTime() + hours * 3_600_000);
    const second = DEMO_EXERCISES[1]!;
    await prisma.actor.createMany({
      data: Array.from({ length: 100 }, (_, i) => ({
        id: `cohort_${i}`,
        kind: ActorKind.VISITOR,
        visitorTokenHash: `cohort-hash-${i}`,
      })),
    });
    await prisma.learningEvent.createMany({
      data: Array.from({ length: 100 }, (_, i) => ({
        id: `cohort_start_${i}`,
        eventType: 'exercise_started',
        dedupKey: `cohort_start_${i}`,
        actorId: `cohort_${i}`,
        guideId: guide.contentId,
        guideRevisionId: guide.revisionId,
        guidePosition: 1,
        exerciseContentId: exercise.contentId,
        exerciseRevisionId: exercise.revisionId,
        occurredAt: time(-400),
      })),
    });
    const first = Array.from({ length: 60 }, (_, i) => ({
      id: `cohort_first_${i}`,
      actorId: `cohort_${i}`,
      exerciseContentId: exercise.contentId,
      exerciseRevisionId: exercise.revisionId,
      idempotencyKey: `first-${i}`,
      selectedOptionId: 'opt_8h',
      isCorrect: true,
      feedbackSnapshot: 'ok',
      createdAt: time(i < 48 ? -300 : -100),
    }));
    const next = Array.from({ length: 40 }, (_, i) => ({
      id: `cohort_second_${i}`,
      actorId: `cohort_${i}`,
      exerciseContentId: second.contentId,
      exerciseRevisionId: second.revisionId,
      idempotencyKey: `second-${i}`,
      selectedOptionId: 'chosen',
      isCorrect: i < 28,
      feedbackSnapshot: 'ok',
      createdAt: time(i < 12 ? -260 : -290),
    }));
    await prisma.attempt.createMany({ data: [...first, ...next] });
    await prisma.learningEvent.createMany({
      data: next.map((row, i) => ({
        id: `cohort_second_event_${i}`,
        eventType: 'attempt_submitted',
        dedupKey: `cohort_second_event_${i}`,
        actorId: row.actorId,
        guideId: guide.contentId,
        guideRevisionId: guide.revisionId,
        guidePosition: 2,
        exerciseContentId: second.contentId,
        exerciseRevisionId: second.revisionId,
        attemptId: row.id,
        isCorrect: row.isCorrect,
        occurredAt: row.createdAt,
      })),
    });
    const res = await request(app.getHttpServer())
      .get('/api/v1/admin/insights')
      .set('x-test-role', 'admin')
      .expect(200);
    expect(res.body.rates.completion).toEqual({ numerator: 60, denominator: 100, rate: 0.6 });
    expect(res.body.rates.secondCase).toEqual({ numerator: 28, denominator: 40, rate: 0.7 });
    expect(res.body.rates.return).toEqual({ numerator: 12, denominator: 48, rate: 0.25 });
  });
});
