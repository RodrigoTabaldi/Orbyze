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

describe('Radar — Persistência, governança, auditoria e RBAC de fontes (PostgreSQL real)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;
  let app: INestApplication;
  let mailSender: InMemoryMailSender;
  let editorCookie = '';
  let memberCookie = '';

  async function createVerifiedUserWithRoles(roles: UserRole[], label: string): Promise<string> {
    const email = `${label.toLowerCase()}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}@exemplo.orbyze.invalid`;
    const password = 'SenhaRadar!2026';

    await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ name: label, email, password })
      .expect(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          emailVerified: true,
          role: roles[0] ?? 'MEMBER',
        },
      });
      for (const role of roles) {
        await tx.userRoleAssignment.upsert({
          where: { userId_role: { userId: user.id, role } },
          create: { userId: user.id, role },
          update: {},
        });
      }
    });

    const signInRes = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ email, password })
      .expect(200);

    return extractCookieHeader(signInRes.headers['set-cookie']);
  }

  beforeAll(async () => {
    prisma = new PrismaClient({
      datasources: { db: { url: databaseUrl } },
    });
    await prisma.$connect();

    mailSender = new InMemoryMailSender();
    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: 'orbyze:test:radar-sources',
        AUTH_SECRET: 'test-secret-radar-sources-governanca-2026-32chars',
        AUTH_TRUSTED_ORIGINS: 'http://127.0.0.1:3000,http://localhost:3000',
        WEB_BASE_URL: 'http://127.0.0.1:3000',
        APP_PUBLIC_URL: 'http://127.0.0.1:3000',
      },
      { loadDotEnv: false },
    );

    app = await createApp({
      logger: false,
      env,
      probes: NOOP_PROBES,
      mailSender,
    });
    await app.init();

    editorCookie = await createVerifiedUserWithRoles(['EDITOR', 'MEMBER'], 'RadarEditor');
    memberCookie = await createVerifiedUserWithRoles(['MEMBER'], 'RadarMember');
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('bloqueia acesso não autorizado, exige CSRF e persiste ciclo completo de governança com auditoria', async () => {
    const slug = `radar-db-${Date.now()}`;

    // Sem sessão -> 401
    await request(app.getHttpServer()).get('/api/v1/admin/radar/sources').expect(401);

    // Membro comum -> 403
    await request(app.getHttpServer())
      .get('/api/v1/admin/radar/sources')
      .set('Cookie', memberCookie)
      .expect(403);

    // Mutação com Origin não confiável -> 403 CSRF
    await request(app.getHttpServer())
      .post('/api/v1/admin/radar/sources')
      .set('Cookie', editorCookie)
      .set('Origin', 'https://evil.example')
      .send({ slug })
      .expect(403);

    // Criação válida pelo editor -> sempre nasce em DRAFT
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/admin/radar/sources')
      .set('Cookie', editorCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({
        slug,
        name: 'Instituto Teste IA',
        organization: 'Instituto Teste',
        category: 'SCIENTIFIC_INSTITUTION',
        language: 'pt-BR',
        topics: ['pesquisa', 'seguranca'],
        approvedDomains: ['instituto-teste.org'],
        approvedEndpoints: ['https://instituto-teste.org/feed.xml'],
        sourceType: 'SCIENTIFIC_PUBLICATION',
        independence: 'ACADEMIC',
        fetchFormat: 'RSS',
        fetchIntervalMinutes: 120,
      })
      .expect(201);

    const sourceId = createRes.body.source.id as string;
    expect(createRes.body.source.status).toBe('DRAFT');
    expect(createRes.body.collectible).toBe(false);
    expect(createRes.body.effectivePermissions.collect).toBe(false);
    expect(createRes.body.auditEvents).toHaveLength(1);
    expect(createRes.body.auditEvents[0].action).toBe('CREATED');

    // Política consultável bloqueia finalidades UNKNOWN
    const policyRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/radar/sources/${sourceId}/policy`)
      .set('Cookie', editorCookie)
      .expect(200);
    expect(policyRes.body.collectible).toBe(false);
    expect(policyRes.body.rights.allowCollect).toBe('UNKNOWN');
    expect(policyRes.body.effectivePermissions.collect).toBe(false);

    // Tentativa de aprovar antes de documentar direitos e referência -> 400
    await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/approve`)
      .set('Cookie', editorCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({})
      .expect(400);

    // Atualiza direitos e referência documentada
    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/radar/sources/${sourceId}`)
      .set('Cookie', editorCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({
        rightsVerificationRef: 'https://instituto-teste.org/termos-rss',
        rightsNotes: 'Apenas metadados e resumo; imagens não autorizadas.',
        rights: {
          allowCollect: 'ALLOWED',
          allowStore: 'ALLOWED',
          allowSummarize: 'ALLOWED',
          allowImageUse: 'DENIED',
        },
        reason: 'Conferência documental de termos RSS',
      })
      .expect(200);
    expect(patchRes.body.source.rightsReviewedAt).not.toBeNull();
    expect(patchRes.body.auditEvents[0].action).toBe('RIGHTS_UPDATED');

    // Aprovação -> APPROVED e collectible: true
    const approveRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/approve`)
      .set('Cookie', editorCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ reason: 'Fonte verificada para piloto' })
      .expect(200);
    expect(approveRes.body.source.status).toBe('APPROVED');
    expect(approveRes.body.collectible).toBe(true);
    expect(approveRes.body.effectivePermissions.collect).toBe(true);
    expect(approveRes.body.effectivePermissions.sendToAi).toBe(false);
    expect(approveRes.body.effectivePermissions.imageUse).toBe(false);

    // Pausa -> PAUSED e collectible: false
    const pauseRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/pause`)
      .set('Cookie', editorCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ reason: 'Manutenção do feed remoto' })
      .expect(200);
    expect(pauseRes.body.source.status).toBe('PAUSED');
    expect(pauseRes.body.collectible).toBe(false);

    // Retoma -> APPROVED
    const resumeRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/resume`)
      .set('Cookie', editorCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ reason: 'Feed estabilizado' })
      .expect(200);
    expect(resumeRes.body.source.status).toBe('APPROVED');

    // Arquiva -> ARCHIVED, depois restaura para DRAFT (nunca auto-aprovado)
    const archiveRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/archive`)
      .set('Cookie', editorCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ reason: 'Substituída por feed oficial' })
      .expect(200);
    expect(archiveRes.body.source.status).toBe('ARCHIVED');

    const restoreRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/sources/${sourceId}/restore-draft`)
      .set('Cookie', editorCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({})
      .expect(200);
    expect(restoreRes.body.source.status).toBe('DRAFT');

    // Verifica histórico completo no PostgreSQL
    const dbEvents = await prisma.radarSourceAuditEvent.findMany({
      where: { sourceId },
      orderBy: { createdAt: 'asc' },
    });
    expect(dbEvents.map((e) => e.action)).toEqual([
      'CREATED',
      'RIGHTS_UPDATED',
      'APPROVED',
      'PAUSED',
      'RESUMED',
      'ARCHIVED',
      'UPDATED',
    ]);
  });
});
