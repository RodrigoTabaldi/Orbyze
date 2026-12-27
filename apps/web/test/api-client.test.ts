import { describe, expect, it } from 'vitest';
import { fetchApiLiveStatus, resolveInternalApiUrl } from '../src/lib/api-client';

describe('@orbyze/web api-client', () => {
  it('usa o endereço interno padrão quando API_INTERNAL_URL não está definida', () => {
    expect(resolveInternalApiUrl({})).toBe('http://127.0.0.1:3001');
  });

  it('usa API_INTERNAL_URL configurável em tempo de requisição', () => {
    expect(resolveInternalApiUrl({ API_INTERNAL_URL: 'http://api.internal:4001/' })).toBe(
      'http://api.internal:4001',
    );
  });

  it('consome GET /health/live da API pelo cliente público', async () => {
    const mockFetch: typeof fetch = async (input) => {
      expect(String(input)).toBe('http://127.0.0.1:3001/health/live');
      return new Response(JSON.stringify({ status: 'ok', service: 'api' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const output = await fetchApiLiveStatus({
      baseUrl: 'http://127.0.0.1:3001',
      fetchImpl: mockFetch,
    });

    expect(output.targetUrl).toBe('http://127.0.0.1:3001');
    expect(output.result.reachable).toBe(true);
    expect(output.result.data).toEqual({ status: 'ok', service: 'api' });
  });
});
