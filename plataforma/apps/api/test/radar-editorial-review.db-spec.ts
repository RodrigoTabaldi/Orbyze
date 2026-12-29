import crypto from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { PrismaClient, UserRole } from '@prisma/client';
import request from 'supertest';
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

describe('Radar — Revisão editorial, publicação e retirada segura (PostgreSQL real)', () => {
  const dbUrl = resolveTestDatabaseUrl();
  const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  let app: INestApplication;
  let editorCookie = '';
  let memberCookie = '';
  const suffix = crypto.randomUUID().slice(0, 8);
  const csrfHeaders = { origin: 'http://127.0.0.1:3000' };

  beforeAll(async () => {
    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: dbUrl,
        REDIS_URL: 'redis://127.0.0.1:6379/0',
        APP_PUBLIC_URL: 'http://127.0.0.1:3000',
        API_PUBLIC_URL: 'http://127.0.0.1:3001',
        AUTH_SECRET: 'test-secret-radar-editorial-review-1234567890',
      },
      { loadDotEnv: false },
    );

    app = await createApp({
      env,
      logger: false,
      probes: NOOP_PROBES,
      mailSender: new InMemoryMailSender(),
    });
    await app.init();

    const editorEmail = `radar-editor-${suffix}@orbyze.invalid`;
    const memberEmail = `radar-member-${suffix}@orbyze.invalid`;
    const password = `OrbyzeTest!${suffix}`;

    await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set(csrfHeaders)
      .send({ email: editorEmail, password, name: 'Editora Radar' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set(csrfHeaders)
      .send({ email: memberEmail, password, name: 'Leitor Comum' })
      .expect(200);

    const editorUser = await prisma.user.findUniqueOrThrow({ where: { email: editorEmail } });
    await prisma.user.update({
      where: { id: editorUser.id },
      data: { emailVerified: true, role: UserRole.EDITOR },
    });
    await prisma.userRoleAssignment.upsert({
      where: { userId_role: { userId: editorUser.id, role: UserRole.EDITOR } },
      update: {},
      create: { userId: editorUser.id, role: UserRole.EDITOR },
    });

    const memberUser = await prisma.user.findUniqueOrThrow({ where: { email: memberEmail } });
    await prisma.user.update({
      where: { id: memberUser.id },
      data: { emailVerified: true },
    });

    const editorLogin = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set(csrfHeaders)
      .send({ email: editorEmail, password })
      .expect(200);
    editorCookie = extractCookieHeader(editorLogin.headers['set-cookie']);

    const memberLogin = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set(csrfHeaders)
      .send({ email: memberEmail, password })
      .expect(200);
    memberCookie = extractCookieHeader(memberLogin.headers['set-cookie']);
  });

  afterAll(async () => {
    await app?.close();
    await prisma.$disconnect();
  });

  it('bloqueia usuário sem permissão, exige direitos/dados, publica em /api/v1/articles e remove ao retirar', async () => {
    const sourceId = `rsrc_db_${suffix}`;
    const runId = `rrun_db_${suffix}`;
    const itemId = `rci_db_${suffix}`;
    const blockedItemId = `rci_blocked_${suffix}`;
    const slug = `radar-noticia-teste-${suffix}`;

    await prisma.topic.upsert({
      where: { slug: 'radar-ia' },
      update: {},
      create: {
        id: `top_${suffix}`,
        slug: 'radar-ia',
        name: 'Radar IA',
        description: 'Notícias e lançamentos verificados sobre inteligência artificial.',
      },
    });

    await prisma.radarSource.create({
      data: {
        id: sourceId,
        slug: `fonte-db-${suffix}`,
        name: 'Fonte Verificada DB',
        organization: 'Org Teste',
        category: 'SCIENTIFIC_INSTITUTION',
        language: 'pt-BR',
        approvedDomains: ['exemplo.org'],
        approvedEndpoints: ['https://exemplo.org/feed.xml'],
        sourceType: 'SCIENTIFIC_PUBLICATION',
        independence: 'ACADEMIC',
        status: 'APPROVED',
        isDemo: false,
        allowCollect: 'ALLOWED',
        allowStore: 'ALLOWED',
        allowSendToAi: 'ALLOWED',
        allowSummarize: 'ALLOWED',
        allowTranslate: 'ALLOWED',
        allowExcerptDisplay: 'ALLOWED',
        allowImageUse: 'DENIED',
      },
    });

    await prisma.radarCollectionRun.create({
      data: {
        id: runId,
        sourceId,
        endpointUrl: 'https://exemplo.org/feed.xml',
        trigger: 'MANUAL',
        status: 'SUCCEEDED',
      },
    });

    await prisma.radarCollectedItem.create({
      data: {
        id: itemId,
        sourceId,
        firstRunId: runId,
        lastRunId: runId,
        externalId: `ext-${suffix}`,
        canonicalUrl: `https://exemplo.org/noticia-${suffix}`,
        identityHash: crypto.createHash('sha256').update(`ext-${suffix}`).digest('hex'),
        title: `Lançamento verificável ${suffix}`,
        status: 'READY_FOR_TRIAGE',
        isPublished: false,
      },
    });

    await prisma.radarCollectedItem.create({
      data: {
        id: blockedItemId,
        sourceId,
        firstRunId: runId,
        lastRunId: runId,
        externalId: `ext-blocked-${suffix}`,
        canonicalUrl: `https://exemplo.org/blocked-${suffix}`,
        identityHash: crypto.createHash('sha256').update(`ext-blocked-${suffix}`).digest('hex'),
        title: `Pauta sem texto suficiente ${suffix}`,
        status: 'READY_FOR_TRIAGE',
        isPublished: false,
      },
    });

    // 1. Membro comum não acessa rotas de revisão editorial
    await request(app.getHttpServer())
      .get('/api/v1/admin/radar/pitches')
      .set('cookie', memberCookie)
      .expect(403);

    // 2. Editor lista e abre a pauta sem expô-la publicamente
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/admin/radar/pitches')
      .set('cookie', editorCookie)
      .expect(200);
    expect(
      listRes.body.items.some((i: { collectedItemId: string }) => i.collectedItemId === itemId),
    ).toBe(true);

    // 3. Bloqueio por dados insuficientes
    await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/pitches/${blockedItemId}/publish`)
      .set('cookie', editorCookie)
      .set(csrfHeaders)
      .send({ humanApproved: true, bodyMarkdown: 'curto' })
      .expect(409);

    // 4. Rascunho salvo permanece privado
    const draftRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/radar/pitches/${itemId}`)
      .set('cookie', editorCookie)
      .set(csrfHeaders)
      .send({
        title: `Notícia revisada ${suffix}`,
        slug,
        topicSlug: 'radar-ia',
        summary: 'Síntese editorial clara e verificada sobre o lançamento.',
        bodyMarkdown:
          'Contexto detalhado com o que mudou, relevância prática e limitações conhecidas.',
      })
      .expect(200);
    expect(draftRes.body.pitch.status).toBe('PENDING_REVIEW');

    await request(app.getHttpServer()).get(`/api/v1/articles/${slug}`).expect(404);

    // 5. Publicação com aprovação humana expõe em /api/v1/articles/:slug
    const pubRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/pitches/${itemId}/publish`)
      .set('cookie', editorCookie)
      .set(csrfHeaders)
      .send({
        expectedVersion: draftRes.body.pitch.version,
        humanApproved: true,
        reason: 'Fontes e direitos conferidos em teste integrado.',
      })
      .expect(200);
    expect(pubRes.body.pitch.status).toBe('PUBLISHED');
    expect(pubRes.body.pitch.contentId).toBeTruthy();

    const publicArticleRes = await request(app.getHttpServer())
      .get(`/api/v1/articles/${slug}`)
      .expect(200);
    expect(publicArticleRes.body.slug).toBe(slug);

    // 6. Retirada / arquivamento remove imediatamente da rota pública e registra auditoria
    const withdrawRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/pitches/${itemId}/withdraw`)
      .set('cookie', editorCookie)
      .set(csrfHeaders)
      .send({
        expectedVersion: pubRes.body.pitch.version,
        reason: 'Retirada de teste após revisão editorial.',
      })
      .expect(200);
    expect(withdrawRes.body.pitch.status).toBe('WITHDRAWN');
    expect(
      withdrawRes.body.auditEvents.some((e: { action: string }) => e.action === 'WITHDRAWN'),
    ).toBe(true);

    await request(app.getHttpServer()).get(`/api/v1/articles/${slug}`).expect(404);
  });
});
