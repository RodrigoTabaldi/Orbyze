import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Queue } from 'bullmq';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadWorkerEnv } from '../src/config/env';
import { startWorkerRuntime, type ManagedWorkerHandle } from '../src/index';

describe.skipIf(process.env.RUN_REDIS_INTEGRATION !== 'true')('worker com Redis real', () => {
  const secret = 'worker_test_secret_more_than_32_characters';
  const prefix = `orbyze:test:worker_${randomUUID()}`;
  const redisUrl = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379/0';
  let requests = 0;
  const server = createServer((req, res) => {
    if (
      req.url !== '/internal/v1/editorial/process-events' ||
      req.headers['x-orbyze-worker-secret'] !== secret
    ) {
      res.writeHead(403).end();
      return;
    }
    requests += 1;
    res
      .writeHead(201, { 'content-type': 'application/json' })
      .end(JSON.stringify({ busy: false, scanned: 1, failedEvents: 0 }));
  });
  let runtime: ManagedWorkerHandle;
  let queue: Queue;

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Servidor de teste indisponível');
    const env = loadWorkerEnv(
      {
        NODE_ENV: 'test',
        REDIS_URL: redisUrl,
        REDIS_KEY_PREFIX: prefix,
        API_INTERNAL_URL: `http://127.0.0.1:${address.port}`,
        WORKER_INTERNAL_SECRET: secret,
      },
      { loadDotEnv: false },
    );
    runtime = await startWorkerRuntime(env);
    queue = new Queue('content.index', { connection: { url: redisUrl }, prefix });
  });

  afterAll(async () => {
    await runtime?.shutdown('test');
    if (queue) {
      await queue.obliterate({ force: true });
      await queue.close();
    }
    const radar = new Queue('radar.collect', { connection: { url: redisUrl }, prefix });
    await radar.obliterate({ force: true });
    await radar.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('consome trabalho e chama a API interna com o segredo configurado', async () => {
    const job = await queue.add('content.index', {
      contentId: 'content-test',
      revisionId: 'revision-test',
    });
    const deadline = Date.now() + 15000;
    let state = await job.getState();
    while (state !== 'completed' && state !== 'failed' && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      state = await job.getState();
    }
    expect(state).toBe('completed');
    // A reconciliação inicial pode compartilhar a requisição com o job.
    expect(requests).toBeGreaterThanOrEqual(1);
  }, 20000);
});
