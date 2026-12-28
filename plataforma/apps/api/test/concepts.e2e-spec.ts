import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { loadApiEnv, type ApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import { InMemoryConceptGraphRepository } from '../src/modules/editorial/infrastructure/in-memory-concept-graph.repository.js';
import type { AuthenticatedAccount } from '../src/modules/identity/domain/account.entity.js';
import type { AuthSessionResolver } from '../src/modules/identity/application/identity-repository.port.js';

function createTestEnv(): ApiEnv {
  return loadApiEnv(
    {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_test',
      REDIS_URL: 'redis://127.0.0.1:6379/0',
      REDIS_KEY_PREFIX: 'orbyze:test:concepts',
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

const EDITOR_ACCOUNT: AuthenticatedAccount = {
  id: 'usr_editor_atlas',
  email: 'editor.atlas@orbyze.invalid',
  emailVerified: true,
  displayName: 'Editora Atlas',
  roles: ['member', 'editor'],
};

describe('Orbyze Atlas API (Supertest + @orbyze/contracts)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let conceptRepo: InMemoryConceptGraphRepository;

  beforeEach(async () => {
    conceptRepo = new InMemoryConceptGraphRepository();
    const sessionResolver: AuthSessionResolver = {
      async resolveFromHeaders() {
        return EDITOR_ACCOUNT;
      },
    };

    app = await createApp({
      logger: false,
      env: createTestEnv(),
      probes: NOOP_PROBES,
      conceptGraphReader: conceptRepo,
      conceptGraphWriter: conceptRepo,
      sessionResolver,
    });
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await app.close();
  });

  it('consulta grafo e detalhe de contexto pelo cliente TypeScript gerado', async () => {
    const client = createOrbyzePublicClient({ baseUrl });

    const graphRes = await client.getConceptGraph({ view: 'graph', q: 'geração aumentada' });
    expect(graphRes.ok).toBe(true);
    if (!graphRes.ok) throw new Error(graphRes.errorMessage);
    expect(graphRes.data.totalNodes).toBe(6);
    expect(graphRes.data.connected).toBe(true);
    expect(graphRes.data.edges).toHaveLength(5);
    expect(graphRes.data.matchedSlugs).toEqual(['rag']);

    const contextoRes = await client.getConceptBySlug('contexto');
    expect(contextoRes.ok).toBe(true);
    if (!contextoRes.ok) throw new Error(contextoRes.errorMessage);
    expect(contextoRes.data.slug).toBe('contexto');
    expect(contextoRes.data.nextGuide?.slug).toBe('trabalho');
    expect(contextoRes.data.prerequisites.map((p) => p.slug)).toEqual(['token']);
    expect(contextoRes.data.related.map((r) => r.slug)).toEqual(['instrucao']);
    expect(contextoRes.data.contextInspector?.heading).toBe('Entender o que o modelo recebeu');
  });

  it('POST /api/v1/admin/concepts/edges devolve 409 com cyclePath em ciclo e aceita RELATED válido', async () => {
    const before = await request(app.getHttpServer())
      .get('/api/v1/concepts?view=graph')
      .expect(200);

    const conflict = await request(app.getHttpServer())
      .post('/api/v1/admin/concepts/edges')
      .set('origin', 'http://127.0.0.1:3000')
      .send({
        fromSlug: 'rag',
        toSlug: 'token',
        kind: 'PREREQUISITE',
      })
      .expect(409);

    expect(conflict.body.code).toBe('PREREQUISITE_CYCLE_DETECTED');
    expect(conflict.body.cyclePath).toEqual(['token', 'contexto', 'rag', 'token']);

    const afterConflict = await request(app.getHttpServer())
      .get('/api/v1/concepts?view=graph')
      .expect(200);
    expect(afterConflict.body.graphVersion).toBe(before.body.graphVersion);

    const validRelated = await request(app.getHttpServer())
      .post('/api/v1/admin/concepts/edges')
      .set('origin', 'http://127.0.0.1:3000')
      .send({
        fromSlug: 'rag',
        toSlug: 'token',
        kind: 'RELATED',
        label: 'Associação complementar',
      })
      .expect(201);

    expect(validRelated.body.kind).toBe('RELATED');
    expect(validRelated.body.graphVersion).not.toBe(before.body.graphVersion);
  });
});
