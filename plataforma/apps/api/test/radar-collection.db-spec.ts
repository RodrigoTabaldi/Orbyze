import crypto from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { QUEUE_NAMES, radarCollectJobSchema } from '@orbyze/contracts/queues';
import { PrismaClient } from '@prisma/client';
import { Worker } from 'bullmq';
import request from 'supertest';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import { InMemoryMailSender } from '../src/modules/identity/infrastructure/smtp-mail.sender.js';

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

describe('Etapa 2 — Radar: coleta agendada/manual, BullMQ/Redis, idempotência e falhas (PostgreSQL + Redis reais)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  const redisUrl = process.env.REDIS_URL?.trim() || 'redis://127.0.0.1:6379/0';
  const redisPrefix = process.env.REDIS_KEY_PREFIX?.trim() || `orbyze:test:radar_${Date.now()}`;
  const workerSecret = 'worker_integration_secret_at_least_32_chars';
  const feedToken = 'feed_integration_token_at_least_32_characters';

  let prisma: PrismaClient;
  let app: INestApplication;
  let apiBaseUrl = '';
  let mailSender: InMemoryMailSender;
  let editorCookie = '';
  let editorUserId = '';

  let feedMode: 'ok' | 'unchanged' | 'forbidden' = 'ok';
  let feedServer: Server;
  let feedBaseUrl = '';
  let bullWorker: Worker;

  async function createVerifiedEditor(): Promise<{ cookie: string; userId: string }> {
    const email = `editor_radar_${Date.now()}_${crypto.randomBytes(2).toString('hex')}@exemplo.orbyze.invalid`;
    const password = 'SenhaRadar!2026';

    await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ name: 'Editor Coleta', email, password })
      .expect(200);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new Error('Usuário de teste não encontrado.');

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, role: 'EDITOR' },
    });
    await prisma.userRoleAssignment.create({
      data: { userId: user.id, role: 'EDITOR' },
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ email, password })
      .expect(200);

    return {
      cookie: extractCookieHeader(loginRes.headers['set-cookie']),
      userId: user.id,
    };
  }

  async function waitForRunStatus(runId: string, expectedStatuses: string[], timeoutMs = 15000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const run = await prisma.radarCollectionRun.findUnique({ where: { id: runId } });
      if (run && expectedStatuses.includes(run.status)) {
        return run;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Timeout aguardando run ${runId} atingir ${expectedStatuses.join('/')}`);
  }

  beforeAll(async () => {
    feedServer = createServer(async (req, res) => {
      if (req.url !== '/internal/v1/feeds/parse') {
        res.writeHead(404).end();
        return;
      }
      if (req.headers['x-orbyze-internal-secret'] !== feedToken) {
        res.writeHead(401).end();
        return;
      }
      if (feedMode === 'forbidden') {
        res.writeHead(422, { 'content-type': 'application/json' }).end(
          JSON.stringify({
            detail: { code: 'ORIGIN_FORBIDDEN', transient: false, retryAfter: null },
          }),
        );
        return;
      }
      if (feedMode === 'unchanged') {
        res.writeHead(200, { 'content-type': 'application/json' }).end(
          JSON.stringify({
            status: 'unchanged',
            etag: '"v1"',
            items: [],
            rejected: 0,
          }),
        );
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' }).end(
        JSON.stringify({
          status: 'changed',
          etag: '"v1"',
          lastModified: 'Mon, 28 Dec 2026 12:00:00 GMT',
          items: [
            {
              externalId: 'guid-rss-1',
              title: 'Novo modelo aberto publicado',
              url: 'https://exemplo-fonte.org/noticias/modelo-1',
              publishedAt: '2026-12-28T12:00:00Z',
            },
            {
              externalId: 'guid-rss-2',
              title: 'Benchmark de agentes avaliado',
              url: 'https://exemplo-fonte.org/noticias/benchmark-2',
              publishedAt: '2026-12-28T13:00:00Z',
            },
          ],
          rejected: 0,
        }),
      );
    });

    await new Promise<void>((resolve) => feedServer.listen(0, '127.0.0.1', resolve));
    const feedAddr = feedServer.address();
    if (!feedAddr || typeof feedAddr === 'string') throw new Error('Feed server indisponível');
    feedBaseUrl = `http://127.0.0.1:${feedAddr.port}`;

    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    mailSender = new InMemoryMailSender();

    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: redisUrl,
        REDIS_KEY_PREFIX: redisPrefix,
        AUTH_SECRET: 'test_auth_secret_with_more_than_32_characters_ok',
        WORKER_INTERNAL_SECRET: workerSecret,
        SMTP_HOST: '127.0.0.1',
        SMTP_PORT: '1025',
      },
      { loadDotEnv: false },
    );

    app = await createApp({ env, mailSender });
    await app.listen(0, '127.0.0.1');
    const apiAddr = app.getHttpServer().address() as { port: number };
    apiBaseUrl = `http://127.0.0.1:${apiAddr.port}`;

    bullWorker = new Worker(
      QUEUE_NAMES.RADAR_COLLECT,
      async (job) => {
        const payload = radarCollectJobSchema.parse(job.data);
        const claimRes = await fetch(
          `${apiBaseUrl}/internal/v1/radar/runs/${payload.runId}/claim`,
          {
            method: 'POST',
            headers: { 'x-orbyze-worker-secret': workerSecret },
          },
        );
        const claim = (await claimRes.json()) as {
          shouldFetch: boolean;
          endpointUrl?: string;
          etag?: string | null;
          lastModified?: string | null;
        };
        if (!claim.shouldFetch || !claim.endpointUrl) {
          return { skipped: true };
        }
        const parseRes = await fetch(`${feedBaseUrl}/internal/v1/feeds/parse`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-orbyze-internal-secret': feedToken,
          },
          body: JSON.stringify({
            sourceId: payload.sourceId,
            url: claim.endpointUrl,
            etag: claim.etag ?? null,
            lastModified: claim.lastModified ?? null,
          }),
        });
        if (!parseRes.ok) {
          const err = (await parseRes.json()) as {
            detail?: { code?: string; transient?: boolean };
          };
          await fetch(`${apiBaseUrl}/internal/v1/radar/runs/${payload.runId}/fail`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-orbyze-worker-secret': workerSecret,
            },
            body: JSON.stringify({
              errorCode: err.detail?.code ?? 'UPSTREAM_REJECTED',
              errorMessage: 'Falha simulada do serviço de feeds.',
              transient: Boolean(err.detail?.transient),
            }),
          });
          throw new Error(err.detail?.code ?? 'UPSTREAM_REJECTED');
        }
        const parsed = await parseRes.json();
        await fetch(`${apiBaseUrl}/internal/v1/radar/runs/${payload.runId}/complete`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-orbyze-worker-secret': workerSecret,
          },
          body: JSON.stringify(parsed),
        });
        return { collected: true };
      },
      { connection: { url: redisUrl, maxRetriesPerRequest: null }, prefix: redisPrefix },
    );

    const editor = await createVerifiedEditor();
    editorCookie = editor.cookie;
    editorUserId = editor.userId;
  }, 30000);

  afterAll(async () => {
    await bullWorker?.close();
    await app?.close();
    await prisma?.$disconnect();
    await new Promise<void>((resolve) => feedServer?.close(() => resolve()));
  });

  it('executa fluxo completo via Redis/BullMQ, garante idempotência, bloqueia publicação automática e trata pausa e falha', async () => {
    // 1. Cria e aprova fonte
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/admin/radar/sources')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .send({
        slug: 'fonte-coleta-real',
        name: 'Fonte Coleta Real',
        organization: 'Instituto IA',
        category: 'INDEPENDENT_MEDIA',
        language: 'pt-BR',
        approvedDomains: ['exemplo-fonte.org'],
        approvedEndpoints: ['https://exemplo-fonte.org/feed.xml'],
        sourceType: 'INDEPENDENT_REPORTING',
        independence: 'INDEPENDENT',
        fetchIntervalMinutes: 60,
        maxItemsPerRun: 10,
        maxRequestsPerHour: 10,
        ownerUserId: editorUserId,
        rightsVerificationRef: 'TERMS-2026-01',
        rights: {
          allowCollect: 'ALLOWED',
          allowStore: 'ALLOWED',
          allowSendToAi: 'DENIED',
          allowSummarize: 'DENIED',
          allowTranslate: 'DENIED',
          allowExcerptDisplay: 'ALLOWED',
          allowImageUse: 'DENIED',
        },
      })
      .expect(201);

    const sourceId = createRes.body.source.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/approve`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .send({})
      .expect(200);

    // 2. Agenda via endpoint interno (como o worker faz) e aguarda conclusão via BullMQ real
    feedMode = 'ok';
    const schedRes = await request(app.getHttpServer())
      .post('/internal/v1/radar/schedule-due')
      .set('x-orbyze-worker-secret', workerSecret)
      .expect(201);

    expect(schedRes.body.scheduled).toHaveLength(1);
    const run1Id = schedRes.body.scheduled[0].runId as string;

    const completedRun1 = await waitForRunStatus(run1Id, ['SUCCEEDED']);
    expect(completedRun1.itemsCreated).toBe(2);
    expect(completedRun1.itemsUpdated).toBe(0);

    const itemsAfter1 = await prisma.radarCollectedItem.findMany({ where: { sourceId } });
    expect(itemsAfter1).toHaveLength(2);
    for (const item of itemsAfter1) {
      expect(item.isPublished).toBe(false);
      expect(item.status).toBe('COLLECTED');
    }

    // 3. Disparo manual com mesma resposta -> idempotência (0 criados, 2 atualizados)
    const manualRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/collect`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .expect(202);

    const run2Id = manualRes.body.id as string;
    const completedRun2 = await waitForRunStatus(run2Id, ['SUCCEEDED']);
    expect(completedRun2.itemsCreated).toBe(0);
    expect(completedRun2.itemsUpdated).toBe(2);

    const itemsAfter2 = await prisma.radarCollectedItem.findMany({ where: { sourceId } });
    expect(itemsAfter2).toHaveLength(2);

    // 4. Falha permanente -> Worker lança erro (não reconhece falha como sucesso) e API registra FAILED
    feedMode = 'forbidden';
    const failTrigger = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/collect`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .expect(202);

    const failedRun = await waitForRunStatus(failTrigger.body.id as string, ['FAILED']);
    expect(failedRun.failureClass).toBe('PERMANENT_FORBIDDEN');
    expect(failedRun.errorCode).toBe('ORIGIN_FORBIDDEN');

    // 5. Fonte pausada -> coleta manual bloqueada com 409
    await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/pause`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .send({ reason: 'Manutenção editorial para validação de pausa' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/collect`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .expect(409);
  }, 30000);
});
