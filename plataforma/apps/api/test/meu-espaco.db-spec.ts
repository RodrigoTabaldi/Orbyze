import crypto from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ActorKind, ContentKind, ContentStatus, PrismaClient } from '@prisma/client';
import request from 'supertest';
import { runDemoSeed } from '../prisma/seed.js';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import { InMemoryMailSender } from '../src/modules/identity/infrastructure/smtp-mail.sender.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { PrismaMeuEspacoRepository } from '../src/modules/learning/infrastructure/prisma-meu-espaco.repository.js';
import {
  hashVisitorToken,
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
    return { reachable: true, serverTimeUtc: '2026-01-01T00:00:00.000Z' };
  },
  async enqueueJob(queueName) {
    return { jobId: 'test-noop', queue: queueName };
  },
};

function resolveTestDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim() || process.env.TEST_DATABASE_URL?.trim();
  if (!url) {
    throw new Error('Defina DATABASE_URL (com sufixo _test) para executar os testes de banco.');
  }
  const dbName = new URL(url).pathname.replace(/^\/+/, '');
  if (!dbName.endsWith('_test') && !dbName.includes('_test_')) {
    throw new Error(`Banco "${dbName}" recusado pela trava de segurança (_test obrigatório).`);
  }
  return url;
}

function extractCookieHeader(setCookies: string[] | string | undefined): string {
  const list = Array.isArray(setCookies) ? setCookies : setCookies ? [setCookies] : [];
  return list
    .map((c) => c.split(';')[0] ?? '')
    .filter(Boolean)
    .join('; ');
}

function mergeCookies(base: string, setCookies: string[] | string | undefined): string {
  const map = new Map<string, string>();
  for (const part of base.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) map.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  const incoming = Array.isArray(setCookies) ? setCookies : setCookies ? [setCookies] : [];
  for (const raw of incoming) {
    const first = (raw.split(';')[0] ?? '').trim();
    const eq = first.indexOf('=');
    if (eq > 0) map.set(first.slice(0, eq), first.slice(eq + 1));
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

describe('MeuEspaco & Retomada (PostgreSQL real)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let repo: PrismaMeuEspacoRepository;
  let env: ReturnType<typeof loadApiEnv>;

  beforeAll(async () => {
    const databaseUrl = resolveTestDatabaseUrl();
    process.env.DATABASE_URL = databaseUrl;

    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await prisma.$connect();
    // A suíte compartilha o banco descartável com outras suítes executadas em série.
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "topics", "users", "actors", "contents" RESTART IDENTITY CASCADE',
    );
    await runDemoSeed(prisma);

    env = loadApiEnv({
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: databaseUrl,
      REDIS_URL: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379',
      AUTH_SECRET: process.env.AUTH_SECRET ?? 'meu-espaco-db-test-secret-123456',
      APP_PUBLIC_URL: 'http://127.0.0.1:3000',
      API_PUBLIC_URL: 'http://127.0.0.1:3001',
      VISITOR_RETENTION_DAYS: '30',
    });

    app = await createApp({
      env,
      probes: NOOP_PROBES,
      mailSender: new InMemoryMailSender(),
    });
    await app.init();

    repo = new PrismaMeuEspacoRepository(app.get(PrismaService), env);
  });

  afterAll(async () => {
    if (app) await app.close();
    if (prisma) {
      await prisma.$executeRawUnsafe(
        'TRUNCATE TABLE "topics", "users", "actors", "contents" RESTART IDENTITY CASCADE',
      );
      await prisma.$disconnect();
    }
  });

  async function registerAndLoginUser(emailPrefix: string) {
    const email = `${emailPrefix}-${crypto.randomUUID().slice(0, 8)}@example.com`;
    const password = 'Orbyze!StrongPassword2026';
    const reg = await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', env.APP_PUBLIC_URL)
      .send({ email, password, name: 'Test User' });
    expect([200, 201]).toContain(reg.status);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });

    const login = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', env.APP_PUBLIC_URL)
      .send({ email, password });
    expect(login.status).toBe(200);
    const cookie = extractCookieHeader(login.headers['set-cookie']);
    return { user, cookie };
  }

  async function getTrabalhoExercises() {
    const guide = await prisma.content.findUniqueOrThrow({
      where: { kind_slug: { kind: ContentKind.GUIDE, slug: 'trabalho' } },
      include: {
        publishedRevision: {
          include: {
            guideDetail: {
              include: {
                exercises: {
                  orderBy: { position: 'asc' },
                  include: {
                    exerciseContent: { select: { id: true, slug: true } },
                    exerciseRevision: {
                      include: { answerKey: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    const exercises = guide.publishedRevision!.guideDetail!.exercises;
    expect(exercises.length).toBeGreaterThanOrEqual(2);
    return { guide, ex1: exercises[0]!, ex2: exercises[1]! };
  }

  it('T1 + Agora não + idempotência + deduplicação de LearningEvent: 4 tentativas históricas, 2 conclusões distintas, 100%', async () => {
    const { ex1, ex2 } = await getTrabalhoExercises();
    const { user, cookie: accountCookie } = await registerAndLoginUser('t1-acc');

    // Conta já concluiu T1 (1 tentativa)
    const accAtt = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${ex1.exerciseContent.slug}/attempts`)
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', accountCookie)
      .set('Idempotency-Key', `acc-t1-${crypto.randomUUID()}`)
      .send({
        revisionId: ex1.exerciseRevisionId,
        optionId: ex1.exerciseRevision.answerKey!.correctOptionId,
      });
    expect([200, 201]).toContain(accAtt.status);

    // Visitante faz 2 tentativas de T1 + 1 tentativa de T2
    const vis1 = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${ex1.exerciseContent.slug}/attempts`)
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Idempotency-Key', `vis-t1-a-${crypto.randomUUID()}`)
      .send({
        revisionId: ex1.exerciseRevisionId,
        optionId: ex1.exerciseRevision.answerKey!.correctOptionId,
      });
    expect([200, 201]).toContain(vis1.status);
    const visitorCookie = extractCookieHeader(vis1.headers['set-cookie']);

    const vis2 = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${ex1.exerciseContent.slug}/attempts`)
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', visitorCookie)
      .set('Idempotency-Key', `vis-t1-b-${crypto.randomUUID()}`)
      .send({
        revisionId: ex1.exerciseRevisionId,
        optionId: ex1.exerciseRevision.answerKey!.correctOptionId,
      });
    expect([200, 201]).toContain(vis2.status);

    const vis3 = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${ex2.exerciseContent.slug}/attempts`)
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', visitorCookie)
      .set('Idempotency-Key', `vis-t2-${crypto.randomUUID()}`)
      .send({
        revisionId: ex2.exerciseRevisionId,
        optionId: ex2.exerciseRevision.answerKey!.correctOptionId,
      });
    expect([200, 201]).toContain(vis3.status);

    const combinedCookie = mergeCookies(accountCookie, [visitorCookie]);

    // 1. Prévia de importação
    const previewRes = await request(app.getHttpServer())
      .get('/api/v1/me/import-preview')
      .set('Cookie', combinedCookie);
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers['cache-control']).toContain('no-store');
    expect(previewRes.body.eligible).toBe(true);
    expect(previewRes.body.totalAttempts).toBe(3);
    expect(previewRes.body.uniqueExercises).toBe(2);
    expect(previewRes.body.retentionDays).toBe(30);
    const previewToken = previewRes.body.previewToken as string;
    expect(typeof previewToken).toBe('string');

    // 2. "Agora não": mantém separado
    const deferRes = await request(app.getHttpServer())
      .post('/api/v1/me/imports')
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', combinedCookie)
      .send({ confirm: false });
    expect(deferRes.status).toBe(200);
    expect(deferRes.body.imported).toBe(false);
    expect(deferRes.body.totalTargetAttempts).toBe(1);

    // 3. "Importar progresso"
    const importRes = await request(app.getHttpServer())
      .post('/api/v1/me/imports')
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', combinedCookie)
      .send({ confirm: true, previewToken });
    expect(importRes.status).toBe(200);
    expect(importRes.body.imported).toBe(true);
    expect(importRes.body.importedAttempts).toBe(3);
    expect(importRes.body.totalTargetAttempts).toBe(4);
    expect(importRes.body.totalDistinctCompletions).toBe(2);
    expect(importRes.body.guideProgress).toBe(100);

    // 4. Replay idempotente com o mesmo previewToken
    const replayRes = await request(app.getHttpServer())
      .post('/api/v1/me/imports')
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', combinedCookie)
      .send({ confirm: true, previewToken });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.idempotentReplay).toBe(true);
    expect(replayRes.body.totalTargetAttempts).toBe(4);

    // 5. Verifica LearningEvent não duplicado (4 attempt_submitted únicos, 3 com originalActorId do visitante)
    const targetActor = await prisma.actor.findUniqueOrThrow({ where: { userId: user.id } });
    const attemptEvents = await prisma.learningEvent.findMany({
      where: { actorId: targetActor.id, eventType: 'attempt_submitted' },
    });
    const uniqueAttemptEventIds = new Set(attemptEvents.map((e) => e.attemptId));
    expect(attemptEvents.length).toBe(4);
    expect(uniqueAttemptEventIds.size).toBe(4);
    expect(attemptEvents.filter((e) => e.originalActorId !== null)).toHaveLength(3);
  });

  it('T2: rollback após criação de vínculo e corrida concorrente entre 2 contas', async () => {
    const { ex1 } = await getTrabalhoExercises();
    const accA = await registerAndLoginUser('t2-acc-a');
    const accB = await registerAndLoginUser('t2-acc-b');

    // Cria visitante com 1 tentativa
    const visRawToken = crypto.randomBytes(16).toString('hex');
    const visActor = await prisma.actor.create({
      data: {
        id: `act_vis_${crypto.randomUUID().replace(/-/g, '')}`,
        kind: ActorKind.VISITOR,
        visitorTokenHash: hashVisitorToken(visRawToken),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
    const signedCookie = `orbyze_visitor_id=${encodeURIComponent(signVisitorToken(visRawToken, env.AUTH_SECRET))}`;
    const attRes = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${ex1.exerciseContent.slug}/attempts`)
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', signedCookie)
      .set('Idempotency-Key', `vis-t2-race-${crypto.randomUUID()}`)
      .send({
        revisionId: ex1.exerciseRevisionId,
        optionId: ex1.exerciseRevision.answerKey!.correctOptionId,
      });
    expect([200, 201]).toContain(attRes.status);

    const previewA = await repo.getImportPreview({
      userId: accA.user.id,
      userEmail: accA.user.email,
      sourceVisitorActorId: visActor.id,
    });
    const previewB = await repo.getImportPreview({
      userId: accB.user.id,
      userEmail: accB.user.email,
      sourceVisitorActorId: visActor.id,
    });
    expect(previewA.eligible).toBe(true);
    expect(previewB.eligible).toBe(true);

    // 1. Simula falha após criar vínculo -> rollback completo
    await expect(
      repo.executeImport({
        userId: accA.user.id,
        sourceVisitorActorId: visActor.id,
        confirm: true,
        previewToken: previewA.previewToken,
        simulateAfterLinkError: true,
      }),
    ).rejects.toThrow('SIMULATED_IMPORT_FAILURE_AFTER_LINK');

    const linkAfterRollback = await prisma.visitorImport.findUnique({
      where: { sourceActorId: visActor.id },
    });
    expect(linkAfterRollback).toBeNull();

    // 2. Corrida concorrente entre A e B: apenas 1 vence
    const [resA, resB] = await Promise.allSettled([
      repo.executeImport({
        userId: accA.user.id,
        sourceVisitorActorId: visActor.id,
        confirm: true,
        previewToken: previewA.previewToken,
      }),
      repo.executeImport({
        userId: accB.user.id,
        sourceVisitorActorId: visActor.id,
        confirm: true,
        previewToken: previewB.previewToken,
      }),
    ]);

    const fulfilled = [resA, resB].filter((r) => r.status === 'fulfilled');
    const rejected = [resA, resB].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
  });

  it('Favoritos idempotentes, guia arquivado preservado e cleanup de visitantes expirados', async () => {
    const { guide, ex1 } = await getTrabalhoExercises();
    const { user, cookie } = await registerAndLoginUser('t3-fav-clean');

    // Favoritos PUT/DELETE idempotentes -> 204
    const put1 = await request(app.getHttpServer())
      .put(`/api/v1/me/favorites/guides/${guide.slug}`)
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', cookie);
    expect(put1.status).toBe(204);

    const put2 = await request(app.getHttpServer())
      .put(`/api/v1/me/favorites/guides/${guide.slug}`)
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', cookie);
    expect(put2.status).toBe(204);

    const spaceWithFav = await request(app.getHttpServer())
      .get('/api/v1/me/space')
      .set('Cookie', cookie);
    expect(spaceWithFav.status).toBe(200);
    expect(spaceWithFav.headers['cache-control']).toContain('no-store');
    expect(
      spaceWithFav.body.favoriteGuides.some(
        (g: { guideSlug: string }) => g.guideSlug === guide.slug,
      ),
    ).toBe(true);

    const del1 = await request(app.getHttpServer())
      .delete(`/api/v1/me/favorites/guides/${guide.slug}`)
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', cookie);
    expect(del1.status).toBe(204);

    const del2 = await request(app.getHttpServer())
      .delete(`/api/v1/me/favorites/guides/${guide.slug}`)
      .set('Origin', env.APP_PUBLIC_URL)
      .set('Cookie', cookie);
    expect(del2.status).toBe(204);

    // Guia arquivado com histórico preservado
    const archivedGuideId = `cnt_arch_${crypto.randomUUID().slice(0, 8)}`;
    const archivedRevId = `rev_arch_${crypto.randomUUID().slice(0, 8)}`;
    await prisma.content.create({
      data: {
        id: archivedGuideId,
        kind: ContentKind.GUIDE,
        slug: `guia-arquivado-${crypto.randomUUID().slice(0, 6)}`,
        status: ContentStatus.ARCHIVED,
        archivedAt: new Date(),
        archiveReason: 'Substituído por nova trilha',
      },
    });
    await prisma.contentRevision.create({
      data: {
        id: archivedRevId,
        contentId: archivedGuideId,
        number: 1,
        title: 'Guia Arquivado Teste',
      },
    });
    await prisma.guideRevision.create({
      data: {
        revisionId: archivedRevId,
        objective: 'Obj',
        level: 'iniciante',
        deliverable: 'Del',
        estimatedMinutes: 5,
      },
    });
    await prisma.guideExercise.create({
      data: {
        id: `ge_arch_${crypto.randomUUID().slice(0, 8)}`,
        guideRevisionId: archivedRevId,
        exerciseContentId: ex1.exerciseContent.id,
        exerciseRevisionId: ex1.exerciseRevisionId,
        position: 1,
      },
    });

    const accActor = await prisma.actor.upsert({
      where: { userId: user.id },
      create: {
        id: `act_acc_${crypto.randomUUID().replace(/-/g, '')}`,
        kind: ActorKind.ACCOUNT,
        userId: user.id,
      },
      update: {},
    });
    const attId = `att_arch_${crypto.randomUUID().slice(0, 8)}`;
    await prisma.attempt.create({
      data: {
        id: attId,
        actorId: accActor.id,
        exerciseContentId: ex1.exerciseContent.id,
        exerciseRevisionId: ex1.exerciseRevisionId,
        idempotencyKey: `idem-${attId}`,
        selectedOptionId: ex1.exerciseRevision.answerKey!.correctOptionId,
        isCorrect: true,
        feedbackSnapshot: 'Correto',
      },
    });
    await prisma.exerciseCompletion.create({
      data: {
        id: `cmp_arch_${crypto.randomUUID().slice(0, 8)}`,
        actorId: accActor.id,
        exerciseContentId: ex1.exerciseContent.id,
        guideId: archivedGuideId,
        firstAttemptId: attId,
        firstExerciseRevisionId: ex1.exerciseRevisionId,
        firstAttemptCorrect: true,
      },
    });
    await prisma.userProgress.create({
      data: {
        id: `prg_arch_${crypto.randomUUID().slice(0, 8)}`,
        actorId: accActor.id,
        guideId: archivedGuideId,
        completedCount: 1,
        totalCount: 1,
        status: 'COMPLETED',
      },
    });

    const dashboardWithArchived = await repo.getDashboard({
      userId: user.id,
      userEmail: user.email,
      actorId: accActor.id,
      actorKind: 'account',
      sourceVisitorActorId: null,
    });
    const archCard = dashboardWithArchived.completedGuides.find(
      (g) => g.guideId === archivedGuideId,
    );
    expect(archCard).toBeDefined();
    expect(archCard?.guideStatus).toBe('ARCHIVED');
    expect(archCard?.archivedNotice).toBeTruthy();

    // Cleanup de visitante expirado descartável vs visitante já importado
    const expiredDisposable = await prisma.actor.create({
      data: {
        id: `act_vis_exp_${crypto.randomUUID().slice(0, 8)}`,
        kind: ActorKind.VISITOR,
        visitorTokenHash: hashVisitorToken(crypto.randomBytes(16).toString('hex')),
        expiresAt: new Date(Date.now() - 86_400_000),
      },
    });
    await prisma.attempt.create({
      data: {
        id: `att_exp_${crypto.randomUUID().slice(0, 8)}`,
        actorId: expiredDisposable.id,
        exerciseContentId: ex1.exerciseContent.id,
        exerciseRevisionId: ex1.exerciseRevisionId,
        idempotencyKey: `idem-exp-${crypto.randomUUID()}`,
        selectedOptionId: 'a',
        isCorrect: false,
        feedbackSnapshot: 'Errado',
      },
    });

    const cleanupRes = await repo.cleanupExpiredVisitors(new Date());
    expect(cleanupRes.expiredDisposableActorsRemoved).toBeGreaterThanOrEqual(1);
    expect(cleanupRes.importedSourceActorsPreserved).toBeGreaterThanOrEqual(1);

    const stillExists = await prisma.actor.findUnique({ where: { id: expiredDisposable.id } });
    expect(stillExists).toBeNull();
  });
});
