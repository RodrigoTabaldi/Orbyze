import type { INestApplication } from '@nestjs/common';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { PrismaClient } from '@prisma/client';
import { runDemoSeed } from '../prisma/seed.js';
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

describe('Orbyze Tools contra PostgreSQL real (PrismaToolCatalogReader + @orbyze/contracts)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;
  let app: INestApplication;
  let baseUrl = '';

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await runDemoSeed(prisma, { nodeEnv: 'test' });

    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: process.env.REDIS_KEY_PREFIX ?? 'orbyze:test:toolsdb',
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
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('lista as 4 fichas do seed, compara na ordem da URL e executa estimativa via cliente gerado', async () => {
    const client = createOrbyzePublicClient({ baseUrl });

    const listRes = await client.listPublishedTools();
    expect(listRes.ok).toBe(true);
    if (listRes.ok) {
      expect(listRes.data.items).toHaveLength(4);
    }

    const compareRes = await client.comparePublishedTools([
      'organizador-atas-demo',
      'api-texto-compacta-demo',
    ]);
    expect(compareRes.ok).toBe(true);
    if (compareRes.ok) {
      expect(compareRes.data.items.map((i) => i.slug)).toEqual([
        'organizador-atas-demo',
        'api-texto-compacta-demo',
      ]);
      expect(compareRes.data.criteria.length).toBeGreaterThanOrEqual(10);
    }

    const estimateRes = await client.estimateToolApiCost({
      calls: 10000,
      inputTokens: 800,
      outputTokens: 200,
      currency: 'BRL',
      inputPerMillion: '2.00',
      outputPerMillion: '8.00',
    });
    expect(estimateRes.ok).toBe(true);
    if (estimateRes.ok) {
      expect(estimateRes.data.total).toBe('32.00');
    }
  });
});
