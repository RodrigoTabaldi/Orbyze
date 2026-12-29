import crypto from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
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

describe('Etapa 3 — Radar: triagem, agrupamento, pontuação explicável e auditoria (PostgreSQL real)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;
  let app: INestApplication;
  let editorCookie = '';
  let editorUserId = '';
  const createdSourceIds: string[] = [];

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await prisma.$connect();

    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: process.env.REDIS_URL?.trim() || 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: `orbyze:test:triage_${Date.now()}`,
        BETTER_AUTH_SECRET: 'test_better_auth_secret_at_least_32_characters_long',
        BETTER_AUTH_URL: 'http://127.0.0.1:3001',
        AI_PROVIDER_ENABLED: 'false',
      },
      { loadDotEnv: false },
    );

    app = await createApp({
      logger: false,
      env,
      mailSender: new InMemoryMailSender(),
    });
    await app.init();

    const email = `editor_triage_${Date.now()}@exemplo.orbyze.invalid`;
    const password = 'SenhaTriage!2026';
    await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ name: 'Editor Triagem', email, password })
      .expect(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    editorUserId = user.id;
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

    editorCookie = extractCookieHeader(loginRes.headers['set-cookie']);
  });

  afterAll(async () => {
    if (createdSourceIds.length > 0) {
      await prisma.radarSource.deleteMany({ where: { id: { in: createdSourceIds } } });
    }
    await prisma.radarEventCluster.deleteMany({
      where: { triages: { none: {} } },
    });
    await prisma.radarScoringConfig.deleteMany({
      where: { version: { startsWith: 'v-test-' } },
    });
    if (editorUserId) {
      await prisma.actor.deleteMany({ where: { userId: editorUserId } });
      await prisma.user.deleteMany({ where: { id: editorUserId } });
    }
    await app?.close();
    await prisma?.$disconnect();
  });

  it('executa triagem persistente, correção manual de agrupamento/decisão e mantém isPublished=false', async () => {
    const srcId = `src_tri_${crypto.randomUUID().slice(0, 8)}`;
    const runId = `run_tri_${crypto.randomUUID().slice(0, 8)}`;
    createdSourceIds.push(srcId);

    await prisma.radarSource.create({
      data: {
        id: srcId,
        slug: srcId,
        name: 'Fonte DB Triagem',
        organization: 'Org DB',
        category: 'INDEPENDENT_MEDIA',
        language: 'pt-BR',
        topics: ['modelos'],
        approvedDomains: ['db.example.com'],
        approvedEndpoints: ['https://db.example.com/rss.xml'],
        sourceType: 'INDEPENDENT_REPORTING',
        independence: 'INDEPENDENT',
        status: 'APPROVED',
        allowCollect: 'ALLOWED',
        allowStore: 'ALLOWED',
        allowSendToAi: 'UNKNOWN',
        allowSummarize: 'ALLOWED',
      },
    });

    await prisma.radarCollectionRun.create({
      data: {
        id: runId,
        sourceId: srcId,
        endpointUrl: 'https://db.example.com/rss.xml',
        trigger: 'MANUAL',
        status: 'SUCCEEDED',
      },
    });

    const item1Id = `item_tri_1_${crypto.randomUUID().slice(0, 8)}`;
    const item2Id = `item_tri_2_${crypto.randomUUID().slice(0, 8)}`;
    await prisma.radarCollectedItem.createMany({
      data: [
        {
          id: item1Id,
          sourceId: srcId,
          firstRunId: runId,
          lastRunId: runId,
          externalId: 'ext-db-1',
          canonicalUrl: `https://db.example.com/${item1Id}`,
          identityHash: `h-${item1Id}`,
          title: 'Novo modelo aberto brasileiro de IA lançado com código público',
          publishedAtSource: new Date(),
          rawMetadataJson: {
            summary:
              'Pesquisadores divulgaram modelo aberto em português com pesos auditáveis e avaliação técnica.',
          },
        },
        {
          id: item2Id,
          sourceId: srcId,
          firstRunId: runId,
          lastRunId: runId,
          externalId: 'ext-db-2',
          canonicalUrl: `https://db.example.com/${item2Id}`,
          identityHash: `h-${item2Id}`,
          title: 'Modelo aberto brasileiro de IA lançado com código público hoje',
          publishedAtSource: new Date(),
          rawMetadataJson: {
            summary:
              'Publicação detalha licença aberta e benchmarks iniciais do novo modelo brasileiro.',
          },
        },
      ],
    });

    // Atualiza configuração de pesos via API
    await request(app.getHttpServer())
      .put('/api/v1/admin/radar/triage/config')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .send({
        version: `v-test-${Date.now()}`,
        relevanceWeight: 30,
        impactWeight: 25,
        recencyWeight: 20,
        reportingQualityWeight: 15,
        audienceInterestWeight: 10,
        minScoreThreshold: 40,
        recencyWindowHours: 168,
        clusterWindowHours: 72,
        clusterSimilarityThreshold: 0.45,
        reason: 'Configuração para teste de integração',
      })
      .expect(200);

    // Executa triagem
    const runRes = await request(app.getHttpServer())
      .post('/api/v1/admin/radar/triage/run')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .send({ sourceId: srcId, enableAi: true })
      .expect(200);

    expect(runRes.body.processedCount).toBe(2);
    expect(runRes.body.aiBlockedByRightsCount).toBe(2);

    // Separa o segundo item em novo agrupamento
    const splitRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/triage/items/${item2Id}/split-cluster`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .send({ reason: 'Separar para revisão editorial independente.' })
      .expect(200);

    expect(splitRes.body.triage.collectedItemId).toBe(item2Id);

    // Sobrescreve decisão
    const overrideRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/radar/triage/items/${item2Id}/override-decision`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie)
      .send({
        decision: 'NEEDS_INVESTIGATION',
        reason: 'Confirmar fonte primária antes de revisar.',
      })
      .expect(200);

    expect(overrideRes.body.triage.decision).toBe('NEEDS_INVESTIGATION');
    expect(overrideRes.body.triage.isManuallyOverridden).toBe(true);

    // Garante que nenhum item foi publicado automaticamente
    const dbItems = await prisma.radarCollectedItem.findMany({
      where: { id: { in: [item1Id, item2Id] } },
    });
    expect(dbItems.every((i) => i.isPublished === false)).toBe(true);

    const audits = await prisma.radarTriageAuditEvent.findMany({
      where: { triage: { collectedItemId: item2Id } },
    });
    expect(audits.map((a) => a.action)).toEqual(
      expect.arrayContaining(['TRIAGED', 'ITEM_SPLIT_CLUSTER', 'DECISION_OVERRIDDEN']),
    );
  });
});
