import { createServer } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { processRadarCollectJob } from '../src/index';

describe('Worker radar.collect — chamada autenticada e tratamento de falhas', () => {
  const workerSecret = 'worker_test_secret_more_than_32_characters';
  const feedToken = 'feed_test_token_more_than_32_characters_ok';

  let mode: 'ok' | 'paused' | 'forbidden' | 'transient' = 'ok';
  let feedCalls = 0;
  let completedCalls = 0;
  let failedCalls = 0;

  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.from(chunk));
    }
    const bodyText = Buffer.concat(chunks).toString('utf8');

    if (req.url === '/internal/v1/radar/runs/run_1/claim') {
      expect(req.headers['x-orbyze-worker-secret']).toBe(workerSecret);
      if (mode === 'paused') {
        res
          .writeHead(200, { 'content-type': 'application/json' })
          .end(JSON.stringify({ shouldFetch: false, reason: 'SOURCE_PAUSED' }));
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' }).end(
        JSON.stringify({
          shouldFetch: true,
          endpointUrl: 'https://exemplo.org/feed.xml',
          etag: '"v1"',
          lastModified: null,
        }),
      );
      return;
    }

    if (req.url === '/internal/v1/feeds/parse') {
      feedCalls += 1;
      expect(req.headers['x-orbyze-internal-secret']).toBe(feedToken);
      if (mode === 'forbidden') {
        res.writeHead(422, { 'content-type': 'application/json' }).end(
          JSON.stringify({
            detail: { code: 'ORIGIN_FORBIDDEN', transient: false, retryAfter: null },
          }),
        );
        return;
      }
      if (mode === 'transient') {
        res.writeHead(503, { 'content-type': 'application/json' }).end(
          JSON.stringify({
            detail: { code: 'UPSTREAM_TEMPORARY', transient: true, retryAfter: '120' },
          }),
        );
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' }).end(
        JSON.stringify({
          status: 'changed',
          etag: '"v2"',
          items: [
            {
              externalId: 'item-1',
              title: 'Pauta de teste',
              url: 'https://exemplo.org/pauta-1',
              publishedAt: '2026-12-28T12:00:00Z',
            },
          ],
          rejected: 0,
        }),
      );
      return;
    }

    if (req.url === '/internal/v1/radar/runs/run_1/complete') {
      completedCalls += 1;
      expect(req.headers['x-orbyze-worker-secret']).toBe(workerSecret);
      const parsed = JSON.parse(bodyText) as { items: unknown[] };
      expect(parsed.items).toHaveLength(1);
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.url === '/internal/v1/radar/runs/run_1/fail') {
      failedCalls += 1;
      expect(req.headers['x-orbyze-worker-secret']).toBe(workerSecret);
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true }));
      return;
    }

    res.writeHead(404).end();
  });

  let baseUrl = '';

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Servidor indisponível');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('coleta e persiste com sucesso quando fonte está ativa', async () => {
    mode = 'ok';
    feedCalls = 0;
    completedCalls = 0;
    failedCalls = 0;

    const result = await processRadarCollectJob(
      {
        API_INTERNAL_URL: baseUrl,
        AI_SERVICE_URL: baseUrl,
        WORKER_INTERNAL_SECRET: workerSecret,
        FEED_SERVICE_TOKEN: feedToken,
      },
      { sourceId: 'src_1', runId: 'run_1' },
    );

    expect(result).toEqual({ skipped: false, status: 'changed', itemsFound: 1 });
    expect(feedCalls).toBe(1);
    expect(completedCalls).toBe(1);
    expect(failedCalls).toBe(0);
  });

  it('ignora sem chamar o serviço Python quando a fonte foi pausada', async () => {
    mode = 'paused';
    feedCalls = 0;
    completedCalls = 0;

    const result = await processRadarCollectJob(
      {
        API_INTERNAL_URL: baseUrl,
        AI_SERVICE_URL: baseUrl,
        WORKER_INTERNAL_SECRET: workerSecret,
        FEED_SERVICE_TOKEN: feedToken,
      },
      { sourceId: 'src_1', runId: 'run_1' },
    );

    expect(result).toEqual({ skipped: true, reason: 'SOURCE_PAUSED' });
    expect(feedCalls).toBe(0);
    expect(completedCalls).toBe(0);
  });

  it('registra falha e lança erro para nunca marcar falha como sucesso', async () => {
    mode = 'forbidden';
    failedCalls = 0;
    completedCalls = 0;

    await expect(
      processRadarCollectJob(
        {
          API_INTERNAL_URL: baseUrl,
          AI_SERVICE_URL: baseUrl,
          WORKER_INTERNAL_SECRET: workerSecret,
          FEED_SERVICE_TOKEN: feedToken,
        },
        { sourceId: 'src_1', runId: 'run_1' },
      ),
    ).rejects.toThrow('ORIGIN_FORBIDDEN');

    expect(failedCalls).toBe(1);
    expect(completedCalls).toBe(0);
  });
});
