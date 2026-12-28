import crypto from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { runDemoSeed } from '../prisma/seed.js';
import { DEMO_EXERCISES } from '../prisma/seed-manifest.js';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import { InMemoryMailSender } from '../src/modules/identity/infrastructure/smtp-mail.sender.js';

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
    .map((entry) => entry.split(';')[0]?.trim())
    .filter((pair): pair is string => Boolean(pair && pair.includes('=')))
    .join('; ');
}

describe('Orbyze Labs — correção determinística, concorrência, idempotência e revisão (PostgreSQL real)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;
  let app: INestApplication;

  const t1Exercise = DEMO_EXERCISES.find((e) => e.key === 'trabalho:1')!;
  const t2Exercise = DEMO_EXERCISES.find((e) => e.key === 'trabalho:2')!;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await runDemoSeed(prisma, { nodeEnv: 'test' });

    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: process.env.REDIS_KEY_PREFIX ?? 'orbyze:test:labs',
        AUTH_SECRET: 'test_only_labs_secret_with_more_than_32_characters_12345',
      },
      { loadDotEnv: false },
    );

    app = await createApp({
      logger: false,
      env,
      probes: NOOP_PROBES,
      mailSender: new InMemoryMailSender(),
    });
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (prisma) {
      await prisma.$disconnect();
    }
  });

  it('lista os 6 exercícios publicados sem expor gabarito privado', async () => {
    const listRes = await request(app.getHttpServer()).get('/api/v1/exercises').expect(200);
    expect(listRes.body.items).toHaveLength(6);
    const serializedList = JSON.stringify(listRes.body);
    expect(serializedList).not.toContain('correctOptionId');
    expect(serializedList).not.toContain('answerKey');
    expect(serializedList).not.toContain('explanationMarkdown');

    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/exercises/${t1Exercise.slug}`)
      .expect(200);
    expect(detailRes.body.slug).toBe(t1Exercise.slug);
    expect(detailRes.body.revisionId).toBe(t1Exercise.revisionId);
    expect(detailRes.body.options).toHaveLength(2);
    const serializedDetail = JSON.stringify(detailRes.body);
    expect(serializedDetail).not.toContain('correctOptionId');
    expect(serializedDetail).not.toContain('answerKey');
    expect(serializedDetail).not.toContain('explanationMarkdown');
    expect(serializedDetail).not.toContain('Sexta-feira é a data da revisão do orçamento');
  });

  it('T1, T2 e fluxo completo: início visitante assinado, 10 envios concorrentes idempotentes, conflito 409, 2ª tentativa preservando 1º resultado e progresso 50% -> 100%', async () => {
    // 1. Início explícito emite cookie visitante HttpOnly assinado pelo servidor
    const startRes = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t1Exercise.slug}/start`)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({})
      .expect(200);

    expect(startRes.body.actorKind).toBe('VISITOR');
    expect(startRes.body.revisionId).toBe(t1Exercise.revisionId);

    const setCookies = startRes.headers['set-cookie'] as string[] | undefined;
    expect(Array.isArray(setCookies)).toBe(true);
    const visitorSetCookie = (setCookies ?? []).find((c) => c.startsWith('orbyze_visitor_id='));
    expect(visitorSetCookie).toBeDefined();
    expect(visitorSetCookie).toContain('HttpOnly');
    expect(visitorSetCookie?.toLowerCase()).toContain('samesite=lax');

    const visitorCookie = extractCookieHeader(setCookies);

    // 2. T1 — Dispara 10 envios concorrentes com a mesma chave e mesmo corpo (alternativa errada opt_sim)
    const idempotencyKey1 = crypto.randomUUID();
    const concurrentResponses = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app.getHttpServer())
          .post(`/api/v1/exercises/${t1Exercise.slug}/attempts`)
          .set('Origin', 'http://127.0.0.1:3000')
          .set('Cookie', visitorCookie)
          .set('Idempotency-Key', idempotencyKey1)
          .send({
            revisionId: t1Exercise.revisionId,
            optionId: 'opt_sim',
          }),
      ),
    );

    const statuses = concurrentResponses.map((r) => r.status);
    expect(statuses.every((s) => s === 200 || s === 201)).toBe(true);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 200)).toHaveLength(9);

    const attemptIds = new Set(concurrentResponses.map((r) => r.body.attemptId));
    expect(attemptIds.size).toBe(1);
    const firstAttemptId = concurrentResponses[0]!.body.attemptId as string;

    expect(concurrentResponses[0]!.body).toMatchObject({
      attemptId: firstAttemptId,
      correct: false,
      firstAttempt: true,
      attemptOrder: 1,
      progress: 50,
      completed: true,
    });
    expect(concurrentResponses[0]!.body.feedback).toContain('Caio');

    // Confirma contagens exatas no banco: 1 tentativa, 1 conclusão, 1 evento de conclusão
    const actorRow = await prisma.attempt.findUnique({
      where: { id: firstAttemptId },
      select: { actorId: true },
    });
    expect(actorRow).not.toBeNull();
    const actorId = actorRow!.actorId;

    const [attemptCountAfterT1, completionCountAfterT1, completionEventCountAfterT1] =
      await Promise.all([
        prisma.attempt.count({ where: { actorId, exerciseContentId: t1Exercise.contentId } }),
        prisma.exerciseCompletion.count({
          where: { actorId, exerciseContentId: t1Exercise.contentId },
        }),
        prisma.learningEvent.count({
          where: {
            actorId,
            exerciseContentId: t1Exercise.contentId,
            eventType: 'exercise_completed',
          },
        }),
      ]);

    expect(attemptCountAfterT1).toBe(1);
    expect(completionCountAfterT1).toBe(1);
    expect(completionEventCountAfterT1).toBe(1);

    // 3. T2 — Reutiliza a mesma chave com outra alternativa -> 409 IDEMPOTENCY_CONFLICT e contagem inalterada
    const conflictRes = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t1Exercise.slug}/attempts`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', visitorCookie)
      .set('Idempotency-Key', idempotencyKey1)
      .send({
        revisionId: t1Exercise.revisionId,
        optionId: 'opt_nao',
      })
      .expect(409);
    expect(conflictRes.body.code).toBe('IDEMPOTENCY_CONFLICT');

    expect(
      await prisma.attempt.count({ where: { actorId, exerciseContentId: t1Exercise.contentId } }),
    ).toBe(1);

    // 4. T2 — Usa chave nova para acertar -> correct: true, firstAttempt: false, 1ª tentativa preservada incorreta
    const idempotencyKey2 = crypto.randomUUID();
    const secondTryRes = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t1Exercise.slug}/attempts`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', visitorCookie)
      .set('Idempotency-Key', idempotencyKey2)
      .send({
        revisionId: t1Exercise.revisionId,
        optionId: 'opt_nao',
      })
      .expect(201);

    expect(secondTryRes.body).toMatchObject({
      correct: true,
      firstAttempt: false,
      attemptOrder: 2,
      progress: 50,
      completed: true,
    });

    // Consulta que comprova preservação do primeiro resultado
    const attemptsOrder = await prisma.attempt.findMany({
      where: { actorId, exerciseContentId: t1Exercise.contentId },
      orderBy: [{ attemptOrder: 'asc' }],
      select: { id: true, attemptOrder: true, isCorrect: true, selectedOptionId: true },
    });
    expect(attemptsOrder).toHaveLength(2);
    expect(attemptsOrder[0]).toMatchObject({
      id: firstAttemptId,
      attemptOrder: 1,
      isCorrect: false,
      selectedOptionId: 'opt_sim',
    });
    expect(attemptsOrder[1]).toMatchObject({
      attemptOrder: 2,
      isCorrect: true,
      selectedOptionId: 'opt_nao',
    });

    const preservedCompletion = await prisma.exerciseCompletion.findUnique({
      where: {
        actorId_exerciseContentId: {
          actorId,
          exerciseContentId: t1Exercise.contentId,
        },
      },
      select: { firstAttemptId: true, firstAttemptCorrect: true },
    });
    expect(preservedCompletion).toEqual({
      firstAttemptId,
      firstAttemptCorrect: false,
    });

    // 5. Conclui o segundo caso do guia trabalho -> progresso vai para 100%
    const t2Res = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t2Exercise.slug}/attempts`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', visitorCookie)
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        revisionId: t2Exercise.revisionId,
        optionId: 'opt_a_definir',
      })
      .expect(201);

    expect(t2Res.body).toMatchObject({
      correct: true,
      firstAttempt: true,
      progress: 100,
      completed: true,
    });
  });

  it('T3 — Rejeita opção de outro exercício (422 sem criar tentativa) e trata mudança de revisão (409 REVISION_EXPIRED + replay 200)', async () => {
    const startRes = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t1Exercise.slug}/start`)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({})
      .expect(200);
    const visitorCookie = extractCookieHeader(startRes.headers['set-cookie']);

    // 1. Envia opção do T2 (opt_a_definir) no T1 -> 422 sem criar tentativa
    const invalidOptRes = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t1Exercise.slug}/attempts`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', visitorCookie)
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        revisionId: t1Exercise.revisionId,
        optionId: 'opt_a_definir',
      })
      .expect(422);
    expect(invalidOptRes.body.code).toBe('INVALID_OPTION');

    // Envia tentativa válida na v1 antes da troca de revisão
    const validV1Key = crypto.randomUUID();
    const validV1Res = await request(app.getHttpServer())
      .post(`/api/v1/exercises/${t1Exercise.slug}/attempts`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', visitorCookie)
      .set('Idempotency-Key', validV1Key)
      .send({
        revisionId: t1Exercise.revisionId,
        optionId: 'opt_nao',
      })
      .expect(201);

    // 2. Promove uma revisão v2 no banco para o exercício T1
    const v2RevisionId = `${t1Exercise.revisionId}_test_v2_${Date.now()}`;
    await prisma.$transaction(async (tx) => {
      await tx.contentRevision.create({
        data: {
          id: v2RevisionId,
          contentId: t1Exercise.contentId,
          number: 99,
          title: `${t1Exercise.title} (v2)`,
          summary: t1Exercise.summary,
          data: {},
        },
      });
      await tx.exerciseRevision.create({
        data: {
          revisionId: v2RevisionId,
          promptMarkdown: t1Exercise.promptMarkdown,
          sourceExcerpt: t1Exercise.sourceExcerpt,
          optionsJson: [
            { id: 'opt_v2_sim', label: 'Sim, confirmado (v2)' },
            { id: 'opt_v2_nao', label: 'Não, sexta é de Caio (v2)' },
          ],
          hintText: t1Exercise.hintText,
          difficulty: t1Exercise.difficulty,
        },
      });
      await tx.exerciseAnswerKey.create({
        data: {
          exerciseRevisionId: v2RevisionId,
          correctOptionId: 'opt_v2_nao',
          explanationMarkdown: 'Revisão v2: sexta é de Caio.',
        },
      });
      await tx.content.update({
        where: { id: t1Exercise.contentId },
        data: { publishedRevisionId: v2RevisionId },
      });
    });

    try {
      // 3. Reenvio idempotente da tentativa já aceita na v1 continua retornando 200!
      const replayOldRes = await request(app.getHttpServer())
        .post(`/api/v1/exercises/${t1Exercise.slug}/attempts`)
        .set('Origin', 'http://127.0.0.1:3000')
        .set('Cookie', visitorCookie)
        .set('Idempotency-Key', validV1Key)
        .send({
          revisionId: t1Exercise.revisionId,
          optionId: 'opt_nao',
        })
        .expect(200);
      expect(replayOldRes.body.attemptId).toBe(validV1Res.body.attemptId);

      // 4. Novo envio usando revisão expirada v1 -> 409 REVISION_EXPIRED
      const expiredRes = await request(app.getHttpServer())
        .post(`/api/v1/exercises/${t1Exercise.slug}/attempts`)
        .set('Origin', 'http://127.0.0.1:3000')
        .set('Cookie', visitorCookie)
        .set('Idempotency-Key', crypto.randomUUID())
        .send({
          revisionId: t1Exercise.revisionId,
          optionId: 'opt_nao',
        })
        .expect(409);
      expect(expiredRes.body.code).toBe('REVISION_EXPIRED');

      // 5. Recarrega a versão atual e envia com v2 -> 201
      const refreshed = await request(app.getHttpServer())
        .get(`/api/v1/exercises/${t1Exercise.slug}`)
        .set('Cookie', visitorCookie)
        .expect(200);
      expect(refreshed.body.revisionId).toBe(v2RevisionId);

      const v2Res = await request(app.getHttpServer())
        .post(`/api/v1/exercises/${t1Exercise.slug}/attempts`)
        .set('Origin', 'http://127.0.0.1:3000')
        .set('Cookie', visitorCookie)
        .set('Idempotency-Key', crypto.randomUUID())
        .send({
          revisionId: v2RevisionId,
          optionId: 'opt_v2_nao',
        })
        .expect(201);
      expect(v2Res.body.correct).toBe(true);
      expect(v2Res.body.revisionId).toBe(v2RevisionId);
    } finally {
      // Restaura v1 para manter limpeza
      await prisma.content.update({
        where: { id: t1Exercise.contentId },
        data: { publishedRevisionId: t1Exercise.revisionId },
      });
    }
  });
});
