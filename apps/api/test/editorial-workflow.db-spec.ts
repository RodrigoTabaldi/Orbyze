import crypto from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { PrismaClient, UserRole } from '@prisma/client';
import request from 'supertest';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import type { WebRevalidationPort } from '../src/modules/editorial/application/editorial-admin.port.js';
import { PrismaSearchProjectionReader } from '../src/modules/editorial/infrastructure/prisma-search-projection.reader.js';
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

function makeDoc(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  };
}

describe('Painel editorial, concorrência, máquina de estados e outbox durável (PostgreSQL real)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;
  let app: INestApplication;
  let mailSender: InMemoryMailSender;
  let revalidatedCalls: Array<{ eventId: string; slug: string }> = [];
  let editorCookie1 = '';
  let editorCookie2 = '';
  let memberCookie = '';

  const revalidationSpy: WebRevalidationPort = {
    async revalidateContent(input) {
      revalidatedCalls.push({ eventId: input.eventId, slug: input.slug });
    },
  };

  async function createVerifiedUserWithRoles(roles: UserRole[], label: string): Promise<string> {
    const email = `${label.toLowerCase()}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}@exemplo.orbyze.invalid`;
    const password = 'SenhaEditorial!2026';

    await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ name: label, email, password })
      .expect(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    });

    for (const role of roles) {
      await prisma.userRoleAssignment.upsert({
        where: { userId_role: { userId: user.id, role } },
        create: { userId: user.id, role },
        update: {},
      });
    }

    const signIn = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ email, password })
      .expect(200);

    return extractCookieHeader(signIn.headers['set-cookie']);
  }

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    mailSender = new InMemoryMailSender();

    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: process.env.REDIS_KEY_PREFIX ?? 'orbyze:test:editorial',
        AUTH_SECRET: 'test_only_auth_secret_with_more_than_32_characters_12345',
        APP_PUBLIC_URL: 'http://127.0.0.1:3000',
        AUTH_BASE_URL: 'http://127.0.0.1:3001',
        AUTH_TRUSTED_ORIGINS: 'http://127.0.0.1:3000,http://localhost:3000,http://127.0.0.1:3001',
        AUTH_RATE_LIMIT_ENABLED: 'false',
        AUTH_GOOGLE_ENABLED: 'false',
      },
      { loadDotEnv: false },
    );

    app = await createApp({
      logger: false,
      env,
      probes: NOOP_PROBES,
      mailSender,
      webRevalidationPort: revalidationSpy,
    });
    await app.init();

    await prisma.topic.upsert({
      where: { slug: 'trabalho-editorial-teste' },
      create: {
        id: 'top_trabalho_editorial_teste',
        slug: 'trabalho-editorial-teste',
        name: 'Trabalho',
      },
      update: {},
    });

    editorCookie1 = await createVerifiedUserWithRoles(
      [UserRole.MEMBER, UserRole.EDITOR],
      'EditorA',
    );
    editorCookie2 = await createVerifiedUserWithRoles(
      [UserRole.MEMBER, UserRole.EDITOR],
      'EditorB',
    );
    memberCookie = await createVerifiedUserWithRoles([UserRole.MEMBER], 'LeitorComum');
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(() => {
    revalidatedCalls = [];
  });

  it('bloqueia conta sem papel editor (403) e sem sessão (401)', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/contents').expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/admin/contents')
      .set('Cookie', memberCookie)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/admin/contents')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', memberCookie)
      .send({ kind: 'ARTICLE', title: 'Tentativa comum', slug: 'tentativa-comum' })
      .expect(403);
  });

  it('T1 — Concorrência otimista: duas sessões na v3; primeira salva v4 e segunda recebe 409 sem criar v5', async () => {
    const slug = `concorrencia-t1-${Date.now()}`;
    const created = await request(app.getHttpServer())
      .post('/api/v1/admin/contents')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({
        kind: 'ARTICLE',
        title: 'Título v1',
        slug,
        topic: 'trabalho-editorial-teste',
        document: makeDoc('Corpo inicial v1'),
      })
      .expect(201);

    const contentId = created.body.id as string;

    // Avança para v2 e v3
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/contents/${contentId}`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({ baseVersion: 1, changes: { title: 'Título v2', document: makeDoc('Corpo v2') } })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/contents/${contentId}`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({ baseVersion: 2, changes: { title: 'Título v3', document: makeDoc('Corpo v3') } })
      .expect(200);

    // Sessão 1 salva v4 a partir de v3
    const savedV4 = await request(app.getHttpServer())
      .patch(`/api/v1/admin/contents/${contentId}`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({
        baseVersion: 3,
        changes: {
          title: 'Título v4 da sessão 1',
          document: makeDoc('Corpo atualizado pela sessão 1'),
        },
      })
      .expect(200);
    expect(savedV4.body.currentVersion).toBe(4);

    // Sessão 2 ainda na v3 tenta salvar -> 409 REVISION_CONFLICT
    const conflict = await request(app.getHttpServer())
      .patch(`/api/v1/admin/contents/${contentId}`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie2)
      .send({
        baseVersion: 3,
        changes: {
          title: 'Texto local da sessão 2',
          document: makeDoc('Corpo digitado na sessão 2'),
        },
      })
      .expect(409);

    expect(conflict.body.code).toBe('REVISION_CONFLICT');
    expect(conflict.body.currentVersion).toBe(4);
    expect(conflict.body.currentSnapshot?.title).toBe('Título v4 da sessão 1');

    // Confirma que v5 NÃO foi criada automaticamente
    const revisionsCount = await prisma.contentRevision.count({ where: { contentId } });
    expect(revisionsCount).toBe(4);
  });

  it('T2 — Publica v1 válida, cria v2 sem fonte (submissão falha apontando campo) e leitor público segue vendo v1 via OpenAPI', async () => {
    const slug = `artigo-t2-${Date.now()}`;
    const created = await request(app.getHttpServer())
      .post('/api/v1/admin/contents')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({
        kind: 'ARTICLE',
        title: 'Versão pública 1',
        slug,
        topic: 'trabalho-editorial-teste',
        summary: 'Resumo autoral da primeira versão publicada.',
        document: makeDoc('Texto completo publicado com fontes verificadas na versão um.'),
        article: {
          sources: [{ label: 'Documentação oficial', url: 'https://orbyze.local/docs' }],
          sourceDate: '2026-12-27T12:00:00.000Z',
          authorName: 'EditorA',
        },
      })
      .expect(201);

    const contentId = created.body.id as string;
    const rev1Id = created.body.workingRevision.id as string;

    // Envia para revisão e publica v1
    await request(app.getHttpServer())
      .post(`/api/v1/admin/contents/${contentId}/submit`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({ revisionId: rev1Id })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/admin/contents/${contentId}/publish`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({ revisionId: rev1Id, version: 1 })
      .expect(200);

    // Cria v2 sem fonte
    const v2 = await request(app.getHttpServer())
      .patch(`/api/v1/admin/contents/${contentId}`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({
        baseVersion: 1,
        changes: {
          title: 'Versão 2 sem fonte',
          document: makeDoc('Nova edição ainda sem fonte cadastrada.'),
          article: {
            sources: [],
            sourceDate: '2026-12-27T12:00:00.000Z',
            authorName: 'EditorA',
          },
        },
      })
      .expect(200);

    const rev2Id = v2.body.workingRevision.id as string;

    // Submissão de v2 deve apontar o campo incompleto article.sources
    const submitV2 = await request(app.getHttpServer())
      .post(`/api/v1/admin/contents/${contentId}/submit`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({ revisionId: rev2Id })
      .expect(400);

    expect(submitV2.body.code).toBe('EDITORIAL_VALIDATION_FAILED');
    expect(
      (submitV2.body.details as Array<{ field: string }>).some(
        (d) => d.field === 'article.sources',
      ),
    ).toBe(true);

    // Leitor público (inclusive pelo cliente @orbyze/contracts) continua vendo v1
    const server = app.getHttpServer();
    if (!server.listening) {
      await app.listen(0, '127.0.0.1');
    }
    const address = server.address() as { port: number };
    const publicClient = createOrbyzePublicClient({
      baseUrl: `http://127.0.0.1:${address.port}`,
    });

    const publicList = await publicClient.listPublishedArticles({
      limit: 50,
      topic: 'trabalho-editorial-teste',
    });
    expect(publicList.ok).toBe(true);
    if (publicList.ok) {
      const found = publicList.data.items.find((item) => item.slug === slug);
      expect(found?.title).toBe('Versão pública 1');
    }

    // Prévia privada exige autorização e traz X-Robots-Tag: noindex
    await request(app.getHttpServer())
      .get(`/api/v1/admin/contents/${contentId}/preview`)
      .expect(401);

    const preview = await request(app.getHttpServer())
      .get(`/api/v1/admin/contents/${contentId}/preview`)
      .set('Cookie', editorCookie1)
      .expect(200);

    expect(preview.headers['x-robots-tag']).toContain('noindex');
    expect(preview.body.previewRevision.title).toBe('Versão 2 sem fonte');
    expect(preview.body.publicRevision.title).toBe('Versão pública 1');
  });

  it('T3 + Arquivamento — Consumidor idempotente de evento pendente executa cada destino 1 vez e arquivamento oculta conteúdo imediatamente', async () => {
    const slug = `evento-t3-${Date.now()}`;
    const created = await request(app.getHttpServer())
      .post('/api/v1/admin/contents')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({
        kind: 'ARTICLE',
        title: 'Artigo com evento pendente',
        slug,
        topic: 'trabalho-editorial-teste',
        summary: 'Resumo completo para testar outbox durável.',
        document: makeDoc('Conteúdo estruturado válido para testar processamento idempotente.'),
        article: {
          sources: [{ label: 'Fonte T3', url: 'https://orbyze.local/t3' }],
          sourceDate: '2026-12-27T12:00:00.000Z',
          authorName: 'EditorA',
        },
      })
      .expect(201);

    const contentId = created.body.id as string;
    const revId = created.body.workingRevision.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/admin/contents/${contentId}/submit`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({ revisionId: revId })
      .expect(200);

    const published = await request(app.getHttpServer())
      .post(`/api/v1/admin/contents/${contentId}/publish`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({ revisionId: revId, version: 1 })
      .expect(200);

    const eventId = published.body.eventId as string;

    // Evento foi persistido como PENDING; revalidação ainda não rodou
    expect(revalidatedCalls.filter((c) => c.eventId === eventId)).toHaveLength(0);

    // 1ª execução do consumidor: processa os 2 destinos (search_projection + web_revalidation)
    await request(app.getHttpServer()).post('/internal/v1/editorial/process-events').expect(403);
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(1330790996, 1) AS acquired`;
      await request(app.getHttpServer())
        .post('/internal/v1/editorial/process-events')
        .set('x-orbyze-worker-secret', 'orbyze_dev_worker_secret_change_this_32_chars')
        .expect(503);
      await request(app.getHttpServer())
        .post('/api/v1/admin/editorial/events/process')
        .set('Origin', 'http://127.0.0.1:3000')
        .set('Cookie', editorCookie1)
        .send({ eventId })
        .expect(503);
    });
    const run1 = await request(app.getHttpServer())
      .post('/internal/v1/editorial/process-events')
      .set('x-orbyze-worker-secret', 'orbyze_dev_worker_secret_change_this_32_chars')
      .expect(201);

    expect(run1.body.failedEvents).toBe(0);
    expect(run1.body.scanned).toBeGreaterThanOrEqual(1);
    expect(revalidatedCalls.filter((c) => c.eventId === eventId)).toHaveLength(1);

    // 2ª execução do mesmo eventId: idempotente -> 0 execuções extras
    const run2 = await request(app.getHttpServer())
      .post('/api/v1/admin/editorial/events/process')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({ eventId })
      .expect(200);

    expect(run2.body.targetExecutions).toBe(0);
    expect(run2.body.skippedAlreadyDelivered).toBe(2);
    expect(revalidatedCalls.filter((c) => c.eventId === eventId)).toHaveLength(1);

    const deliveries = await prisma.editorialEventDelivery.findMany({ where: { eventId } });
    expect(deliveries.every((d) => d.executedCount === 1)).toBe(true);

    // Arquiva o artigo e verifica que desaparece imediatamente da leitura e da projeção mesmo antes do consumidor rodar
    await request(app.getHttpServer())
      .post(`/api/v1/admin/contents/${contentId}/archive`)
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', editorCookie1)
      .send({ reason: 'Fonte retirada pelo autor', version: 1 })
      .expect(200);

    const readerCheck = await request(app.getHttpServer())
      .get('/api/v1/articles?limit=50')
      .expect(200);
    expect((readerCheck.body.items as Array<{ slug: string }>).some((i) => i.slug === slug)).toBe(
      false,
    );

    const searchReader = new PrismaSearchProjectionReader(
      prisma as unknown as ConstructorParameters<typeof PrismaSearchProjectionReader>[0],
    );
    const searchEntries = await searchReader.listPublicEntries({ query: slug });
    expect(searchEntries).toHaveLength(0);
  });
});
