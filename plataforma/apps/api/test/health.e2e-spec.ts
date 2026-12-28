import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ApiEnvValidationError, loadApiEnv, type ApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import { JobsController } from '../src/jobs/jobs.controller.js';

function createTestEnv(): ApiEnv {
  return loadApiEnv(
    {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_test',
      REDIS_URL: 'redis://127.0.0.1:6379/0',
      REDIS_KEY_PREFIX: 'orbyze:test:unit',
      HEALTH_CHECK_TIMEOUT_MS: '1000',
    },
    { loadDotEnv: false },
  );
}

describe('API Config & Health Contracts (e2e)', () => {
  it('recusa inicialização sem DATABASE_URL citando apenas o nome ausente sem expor valores', () => {
    const secretRedis = 'redis://usuario:segredo-nao-expor@127.0.0.1:6379/0';
    let caught: unknown;
    try {
      loadApiEnv(
        {
          REDIS_URL: secretRedis,
        },
        { loadDotEnv: false },
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiEnvValidationError);
    const err = caught as ApiEnvValidationError;
    expect(err.invalidKeys).toEqual(['DATABASE_URL']);
    expect(err.message).toContain('DATABASE_URL');
    expect(err.message).not.toContain('segredo-nao-expor');
  });

  it('desativa provedores pagos de IA e login social por padrão', () => {
    const env = createTestEnv();
    expect(env.AUTH_GOOGLE_ENABLED).toBe(false);
    expect(env.AI_PROVIDER_ENABLED).toBe(false);
  });

  it('exige credenciais SMTP completas em produção sem expor a senha', () => {
    const base = {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://localhost/orbyze',
      REDIS_URL: 'redis://localhost:6379',
      AUTH_SECRET: 'a'.repeat(32),
      WORKER_INTERNAL_SECRET: 'w'.repeat(32),
      AI_INTERNAL_SECRET: 'i'.repeat(32),
      SMTP_USER: 'usuario',
    };
    expect(() => loadApiEnv(base, { loadDotEnv: false })).toThrow(ApiEnvValidationError);
    const env = loadApiEnv(
      { ...base, SMTP_PASSWORD: 'segredo', SMTP_SECURE: 'true' },
      { loadDotEnv: false },
    );
    expect(env.SMTP_SECURE).toBe(true);
    expect(env.SMTP_USER).toBe('usuario');
  });

  it('não aceita tarefas pela rota de diagnóstico em produção', async () => {
    const env = { ...createTestEnv(), NODE_ENV: 'production' as const };
    const probes = {
      enqueueJob: async () => {
        throw new Error('Não deve enfileirar');
      },
    } as unknown as HealthProbes;
    let status = 0;
    const response = {
      status(code: number) {
        status = code;
        return this;
      },
      json() {},
    };
    await new JobsController(env, probes).createJob({}, response);
    expect(status).toBe(404);
  });

  describe('estados exigidos de /health/live, /health/ready, /health/read e POST /api/v1/jobs', () => {
    let app: INestApplication;
    let dbUp = true;
    let queueUp = true;

    const fakeProbes: HealthProbes = {
      async checkDatabase() {
        return dbUp;
      },
      async checkQueue() {
        return queueUp;
      },
      async readDatabaseProbe() {
        return dbUp
          ? { reachable: true, serverTimeUtc: '2026-12-27T12:00:00Z' }
          : { reachable: false, serverTimeUtc: null };
      },
      async enqueueJob(queueName) {
        if (!queueUp) {
          throw new Error('QUEUE_UNAVAILABLE');
        }
        return { jobId: 'job-1', queue: queueName };
      },
    };

    beforeAll(async () => {
      app = await createApp({
        logger: false,
        env: createTestEnv(),
        probes: fakeProbes,
      });
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    beforeEach(() => {
      dbUp = true;
      queueUp = true;
    });

    it('GET /health/live retorna 200 mesmo quando dependências caem', async () => {
      dbUp = false;
      queueUp = false;
      const response = await request(app.getHttpServer()).get('/health/live').expect(200);
      expect(response.body).toEqual({ status: 'ok', service: 'api' });
    });

    it('GET /health/ready retorna 200 ok quando banco e fila estão ativos', async () => {
      const response = await request(app.getHttpServer()).get('/health/ready').expect(200);
      expect(response.body).toEqual({
        status: 'ok',
        database: 'up',
        queue: 'up',
      });
    });

    it('GET /health/ready retorna 200 degraded quando Redis cai, preservando leitura e recusando nova tarefa com 503', async () => {
      queueUp = false;

      const ready = await request(app.getHttpServer()).get('/health/ready').expect(200);
      expect(ready.body).toEqual({
        status: 'degraded',
        database: 'up',
        queue: 'down',
      });

      const read = await request(app.getHttpServer()).get('/health/read').expect(200);
      expect(read.body.database).toBe('up');

      const job = await request(app.getHttpServer())
        .post('/api/v1/jobs')
        .send({
          queue: 'radar.collect',
          payload: { sourceId: 's1', runId: 'r1' },
        })
        .expect(503);

      expect(job.body).toEqual({
        code: 'QUEUE_UNAVAILABLE',
        retryable: true,
      });
    });

    it('GET /health/ready retorna 503 unavailable quando o banco cai', async () => {
      dbUp = false;
      queueUp = true;

      const ready = await request(app.getHttpServer()).get('/health/ready').expect(503);
      expect(ready.body).toEqual({
        status: 'unavailable',
        database: 'down',
      });

      await request(app.getHttpServer()).get('/health/read').expect(503);
    });

    it('POST /api/v1/jobs enfileira com 202 quando a fila está disponível', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/jobs')
        .send({
          queue: 'content.index',
          payload: { contentId: 'c1', revisionId: 'rev-1' },
        })
        .expect(202);

      expect(response.body).toEqual({
        status: 'queued',
        queue: 'content.index',
        jobId: 'job-1',
      });
    });
  });

  it('executa sondagens de banco e fila em paralelo dentro do prazo', async () => {
    const parallelProbes: HealthProbes = {
      async checkDatabase() {
        await new Promise((resolve) => setTimeout(resolve, 120));
        return true;
      },
      async checkQueue() {
        await new Promise((resolve) => setTimeout(resolve, 120));
        return true;
      },
      async readDatabaseProbe() {
        return { reachable: true, serverTimeUtc: '2026-12-27T12:00:00Z' };
      },
      async enqueueJob(queueName) {
        return { jobId: 'j1', queue: queueName };
      },
    };

    const app = await createApp({
      logger: false,
      env: createTestEnv(),
      probes: parallelProbes,
    });
    await app.init();
    try {
      const start = Date.now();
      await request(app.getHttpServer()).get('/health/ready').expect(200);
      const elapsed = Date.now() - start;
      // Em paralelo, duas sondagens de 120ms levam ~120ms (bem abaixo de 220ms).
      expect(elapsed).toBeLessThan(220);
    } finally {
      await app.close();
    }
  });
});
