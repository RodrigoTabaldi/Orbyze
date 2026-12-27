import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { loadApiEnv, type ApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import type { ArticleEntity } from '../src/modules/editorial/domain/article.entity.js';
import { InMemoryArticleReader } from '../src/modules/editorial/infrastructure/in-memory-article.reader.js';

function createTestEnv(): ApiEnv {
  return loadApiEnv(
    {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_test',
      REDIS_URL: 'redis://127.0.0.1:6379/0',
      REDIS_KEY_PREFIX: 'orbyze:test:articles',
    },
    { loadDotEnv: false },
  );
}

const NOOP_PROBES: HealthProbes = {
  async checkDatabase() {
    return true;
  },
  async checkQueue() {
    return true;
  },
  async readDatabaseProbe() {
    return { reachable: true, serverTimeUtc: '2026-01-10T12:00:00.000Z' };
  },
  async enqueueJob(queueName) {
    return { jobId: 'job-1', queue: queueName };
  },
};

function createFixtureArticles(): ArticleEntity[] {
  return [
    {
      id: 'art_01J0000000000000000000003',
      slug: 'atas',
      topic: 'trabalho',
      status: 'PUBLISHED',
      publishedAt: new Date('2026-01-10T12:00:00.000Z'),
      publishedRevision: {
        id: 'rev_01J0000000000000000000003',
        number: 1,
        title: 'Como conferir uma ata',
        summary: 'Passo a passo para conferir prazos e responsáveis.',
        type: 'analysis',
        featured: true,
        readingMinutes: 4,
        eventDate: null,
        reviewedAt: null,
        createdAt: new Date('2026-01-10T11:30:00.000Z'),
      },
    },
    {
      id: 'art_01J0000000000000000000002',
      slug: 'resumos-com-fonte',
      topic: 'trabalho',
      status: 'PUBLISHED',
      publishedAt: new Date('2026-01-10T12:00:00.000Z'),
      publishedRevision: {
        id: 'rev_01J0000000000000000000002',
        number: 1,
        title: 'Resumos com fonte verificada',
        summary: null,
        type: 'analysis',
        featured: false,
        readingMinutes: 5,
        eventDate: null,
        reviewedAt: null,
        createdAt: new Date('2026-01-10T11:00:00.000Z'),
      },
    },
    {
      id: 'art_01J0000000000000000000001',
      slug: 'guia-inicial-ia',
      topic: 'trabalho',
      status: 'PUBLISHED',
      publishedAt: new Date('2026-01-09T12:00:00.000Z'),
      publishedRevision: {
        id: 'rev_01J0000000000000000000001',
        number: 1,
        title: 'Guia inicial de revisão com IA',
        summary: 'Critérios objetivos de conferência.',
        type: 'editorial_guide',
        featured: false,
        readingMinutes: null,
        eventDate: null,
        reviewedAt: null,
        createdAt: new Date('2026-01-09T11:00:00.000Z'),
      },
    },
    {
      id: 'art_01J0000000000000000000099',
      slug: 'rascunho-nao-publicado',
      topic: 'trabalho',
      status: 'DRAFT',
      publishedAt: null,
      publishedRevision: null,
    },
  ];
}

describe('GET /api/v1/articles (e2e + cliente @orbyze/contracts)', () => {
  let app: INestApplication;
  let reader: InMemoryArticleReader;
  let capturedLogs: Record<string, unknown>[];
  let baseUrl: string;

  beforeEach(async () => {
    reader = new InMemoryArticleReader(createFixtureArticles());
    capturedLogs = [];
    app = await createApp({
      logger: false,
      env: createTestEnv(),
      probes: NOOP_PROBES,
      articleReader: reader,
      logWriter: (entry) => capturedLogs.push(entry),
    });
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await app.close();
  });

  it('T1: pagina a3, a2 (mesma data) e a1 sem repetições, mantendo rascunho oculto e nextCursor nulo no fim', async () => {
    const p1 = await request(app.getHttpServer())
      .get('/api/v1/articles?limit=1&topic=trabalho')
      .expect(200);
    expect(p1.body.items).toHaveLength(1);
    expect(p1.body.items[0].id).toBe('art_01J0000000000000000000003');
    expect(p1.body.items[0].publishedAt).toBe('2026-01-10T12:00:00.000Z');
    expect(typeof p1.body.nextCursor).toBe('string');

    const p2 = await request(app.getHttpServer())
      .get(
        `/api/v1/articles?limit=1&topic=trabalho&cursor=${encodeURIComponent(p1.body.nextCursor)}`,
      )
      .expect(200);
    expect(p2.body.items).toHaveLength(1);
    expect(p2.body.items[0].id).toBe('art_01J0000000000000000000002');
    expect(p2.body.items[0].summary).toBeNull();
    expect(typeof p2.body.nextCursor).toBe('string');

    const p3 = await request(app.getHttpServer())
      .get(
        `/api/v1/articles?limit=1&topic=trabalho&cursor=${encodeURIComponent(p2.body.nextCursor)}`,
      )
      .expect(200);
    expect(p3.body.items).toHaveLength(1);
    expect(p3.body.items[0].id).toBe('art_01J0000000000000000000001');
    expect(p3.body.nextCursor).toBeNull();

    const seenIds = [p1.body.items[0].id, p2.body.items[0].id, p3.body.items[0].id];
    expect(new Set(seenIds).size).toBe(3);
    expect(seenIds).not.toContain('art_01J0000000000000000000099');
  });

  it('T2: inserir artigo mais novo após página 1 não duplica ao continuar e aparece ao reiniciar', async () => {
    const p1 = await request(app.getHttpServer()).get('/api/v1/articles?limit=1').expect(200);
    expect(p1.body.items[0].id).toBe('art_01J0000000000000000000003');

    reader.addArticle({
      id: 'art_01J0000000000000000000004',
      slug: 'lancamento-novo',
      topic: 'trabalho',
      status: 'PUBLISHED',
      publishedAt: new Date('2026-01-11T12:00:00.000Z'),
      publishedRevision: {
        id: 'rev_01J0000000000000000000004',
        number: 1,
        title: 'Novo lançamento publicado após página 1',
        summary: 'Publicado no meio da paginação.',
        type: 'news',
        featured: false,
        readingMinutes: 3,
        eventDate: new Date('2026-01-11T10:00:00.000Z'),
        reviewedAt: null,
        createdAt: new Date('2026-01-11T11:45:00.000Z'),
      },
    });

    const p2 = await request(app.getHttpServer())
      .get(`/api/v1/articles?limit=1&cursor=${encodeURIComponent(p1.body.nextCursor)}`)
      .expect(200);
    expect(p2.body.items[0].id).toBe('art_01J0000000000000000000002');

    const fresh = await request(app.getHttpServer()).get('/api/v1/articles?limit=1').expect(200);
    expect(fresh.body.items[0].id).toBe('art_01J0000000000000000000004');
  });

  it('padroniza erro INVALID_QUERY com requestId sincronizado com header e log estruturado', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/articles?limit=51')
      .set('cookie', 'orbyze_session=segredo-cookie')
      .set('authorization', 'Bearer segredo-token')
      .expect(400);

    expect(res.body.code).toBe('INVALID_QUERY');
    expect(res.body.message).toBe('Use de 1 a 50.');
    expect(typeof res.body.requestId).toBe('string');
    expect(res.headers['x-request-id']).toBe(res.body.requestId);

    const matchingLog = capturedLogs.find((entry) => entry.requestId === res.body.requestId);
    expect(matchingLog).toBeDefined();
    expect(matchingLog?.statusCode).toBe(400);
    expect(matchingLog?.errorCode).toBe('INVALID_QUERY');
    expect(typeof matchingLog?.durationMs).toBe('number');
    expect(JSON.stringify(matchingLog)).not.toContain('segredo-cookie');
    expect(JSON.stringify(matchingLog)).not.toContain('segredo-token');
  });

  it('rejeita cursor inválido e cursor com tema alterado com INVALID_CURSOR e retorna lista vazia', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/articles?cursor=nao-e-base64-valido!!!')
      .expect(400)
      .expect((res) => {
        expect(res.body.code).toBe('INVALID_CURSOR');
        expect(typeof res.body.requestId).toBe('string');
      });

    const p1 = await request(app.getHttpServer())
      .get('/api/v1/articles?limit=1&topic=trabalho')
      .expect(200);

    await request(app.getHttpServer())
      .get(
        `/api/v1/articles?limit=1&topic=estudos&cursor=${encodeURIComponent(p1.body.nextCursor)}`,
      )
      .expect(400)
      .expect((res) => {
        expect(res.body.code).toBe('INVALID_CURSOR');
      });

    const empty = await request(app.getHttpServer())
      .get('/api/v1/articles?topic=desenvolvimento')
      .expect(200);
    expect(empty.body).toEqual({ items: [], nextCursor: null });
  });

  it('consome a resposta paginada pelo cliente TypeScript gerado (@orbyze/contracts)', async () => {
    const client = createOrbyzePublicClient({ baseUrl });

    const page1 = await client.listPublishedArticles(
      { limit: 2, topic: 'trabalho' },
      { headers: { 'x-request-id': 'req-client-int-1' } },
    );

    expect(page1.ok).toBe(true);
    if (!page1.ok) {
      throw new Error(page1.errorMessage);
    }
    expect(page1.requestId).toBe('req-client-int-1');
    expect(page1.data.items).toHaveLength(2);
    expect(page1.data.nextCursor).not.toBeNull();

    const page2 = await client.listPublishedArticles({
      limit: 2,
      topic: 'trabalho',
      cursor: page1.data.nextCursor ?? undefined,
    });
    expect(page2.ok).toBe(true);
    if (!page2.ok) {
      throw new Error(page2.errorMessage);
    }
    expect(page2.data.items).toHaveLength(1);
    expect(page2.data.nextCursor).toBeNull();

    const invalid = await client.listPublishedArticles({ limit: 51 });
    expect(invalid.ok).toBe(false);
    if (invalid.ok) {
      throw new Error('Esperava erro 400');
    }
    expect(invalid.httpStatus).toBe(400);
    expect(invalid.error?.code).toBe('INVALID_QUERY');
    expect(invalid.requestId).toBe(invalid.error?.requestId);

    // Detalhe por slug publicado e 404 ARTICLE_NOT_FOUND para rascunho via @orbyze/contracts
    const detailOk = await client.getPublishedArticleBySlug('atas');
    expect(detailOk.ok).toBe(true);
    if (detailOk.ok) {
      expect(detailOk.data.slug).toBe('atas');
      expect(detailOk.data.type).toBe('analysis');
    }

    const detailDraft = await client.getPublishedArticleBySlug('rascunho-nao-publicado');
    expect(detailDraft.ok).toBe(false);
    if (!detailDraft.ok) {
      expect(detailDraft.httpStatus).toBe(404);
      expect(detailDraft.error?.code).toBe('ARTICLE_NOT_FOUND');
    }
  });
});
