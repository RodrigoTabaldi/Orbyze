import { describe, expect, it } from 'vitest';
import { createOrbyzePublicClient, healthLiveResponseSchema } from '../src/public';
import {
  ALL_QUEUE_DEFINITIONS,
  QUEUE_NAMES,
  contentIndexJobSchema,
  radarCollectJobSchema,
} from '../src/queues';

describe('@orbyze/contracts', () => {
  it('valida a resposta padrão de /health/live', () => {
    const parsed = healthLiveResponseSchema.parse({
      status: 'ok',
      service: 'api',
    });
    expect(parsed).toEqual({ status: 'ok', service: 'api' });
  });

  it('consulta /health/live via cliente público', async () => {
    const mockFetch: typeof fetch = async (input) => {
      expect(String(input)).toBe('http://127.0.0.1:3001/health/live');
      return new Response(JSON.stringify({ status: 'ok', service: 'api' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const client = createOrbyzePublicClient({
      baseUrl: 'http://127.0.0.1:3001/',
      fetchImpl: mockFetch,
    });

    const result = await client.getHealthLive();
    expect(result).toEqual({
      reachable: true,
      httpStatus: 200,
      data: { status: 'ok', service: 'api' },
      error: null,
    });
  });

  it('trata falha de conexão de forma segura no cliente público', async () => {
    const failingFetch: typeof fetch = async () => {
      throw new Error('ECONNREFUSED');
    };

    const client = createOrbyzePublicClient({
      baseUrl: 'http://127.0.0.1:3001',
      fetchImpl: failingFetch,
    });

    const result = await client.getHealthLive();
    expect(result.reachable).toBe(false);
    expect(result.data).toBeNull();
    expect(result.error).toBeTruthy();
  });

  it('lista artigos enviando headers por requisição e suporta cancelamento via AbortSignal', async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      expect(String(input)).toBe('http://127.0.0.1:3001/api/v1/articles?limit=1&topic=trabalho');
      const headers = init?.headers as Record<string, string>;
      expect(headers['x-request-id']).toBe('req-custom-1');
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 'art_01J0000000000000000000003',
              slug: 'atas',
              type: 'news',
              featured: false,
              title: 'Como conferir uma ata',
              summary: null,
              topic: 'trabalho',
              readingMinutes: 4,
              eventDate: null,
              publishedAt: '2026-01-10T12:00:00.000Z',
              reviewedAt: null,
            },
          ],
          nextCursor: null,
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json', 'x-request-id': 'req-custom-1' },
        },
      );
    };

    const client = createOrbyzePublicClient({
      baseUrl: 'http://127.0.0.1:3001',
      fetchImpl: mockFetch,
    });

    const response = await client.listPublishedArticles(
      { limit: 1, topic: 'trabalho' },
      { headers: { 'x-request-id': 'req-custom-1' } },
    );
    expect(response.ok).toBe(true);
    if (!response.ok) throw new Error(response.errorMessage);
    expect(response.requestId).toBe('req-custom-1');
    expect(response.data.items).toHaveLength(1);
    expect(response.data.nextCursor).toBeNull();

    const controller = new AbortController();
    controller.abort();
    const cancelled = await client.listPublishedArticles({}, { signal: controller.signal });
    expect(cancelled.ok).toBe(false);
    expect(cancelled.errorMessage).toContain('cancelada');
  });

  it('trata respostas de erro sem corpo JSON sem falhar no parse', async () => {
    const htmlErrorFetch: typeof fetch = async () =>
      new Response('<html><body>502 Bad Gateway</body></html>', {
        status: 502,
        headers: {
          'content-type': 'text/html',
          'x-request-id': 'proxy-502',
        },
      });

    const client = createOrbyzePublicClient({
      baseUrl: 'http://127.0.0.1:3001',
      fetchImpl: htmlErrorFetch,
    });

    const result = await client.listPublishedArticles({ limit: 5 });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('Esperava erro 502');
    expect(result.httpStatus).toBe(502);
    expect(result.requestId).toBe('proxy-502');
    expect(result.error).toBeNull();
    expect(result.errorMessage).toContain('sem corpo JSON');
  });

  it('expõe esquemas de fila válidos para API e Worker', () => {
    expect(ALL_QUEUE_DEFINITIONS.map((q) => q.name)).toEqual([
      QUEUE_NAMES.RADAR_COLLECT,
      QUEUE_NAMES.CONTENT_INDEX,
    ]);
    expect(radarCollectJobSchema.parse({ sourceId: 's1', runId: 'run-1' })).toEqual({
      sourceId: 's1',
      runId: 'run-1',
    });
    expect(contentIndexJobSchema.parse({ contentId: 'c1', revisionId: 'r1' })).toEqual({
      contentId: 'c1',
      revisionId: 'r1',
    });
  });
});
