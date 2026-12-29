import { loadWebEnv } from '../config/env';

const FORWARDED_REQUEST_HEADERS = [
  'accept',
  'content-type',
  'cookie',
  'idempotency-key',
  'origin',
  'referer',
  'sec-fetch-site',
  'user-agent',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-request-id',
] as const;

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'location',
  'retry-after',
  'x-orbyze-cache',
  'x-request-id',
  'x-retry-after',
] as const;

/**
 * Encaminha apenas o contexto necessário da requisição atual para a API interna,
 * sem manter cookies ou estado global entre requisições de pessoas diferentes.
 */
export async function proxyRequestToApi(request: Request, targetPath: string): Promise<Response> {
  const env = loadWebEnv();
  const baseUrl = env.API_INTERNAL_URL.replace(/\/+$/, '');
  const incomingUrl = new URL(request.url);
  const upstreamUrl = `${baseUrl}${targetPath}${incomingUrl.search}`;

  const upstreamHeaders = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) {
      upstreamHeaders.set(name, value);
    }
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetch(upstreamUrl, {
      method,
      headers: upstreamHeaders,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: 'no-store',
      redirect: 'manual',
    });
  } catch {
    return new Response(
      JSON.stringify({
        code: 'API_UNREACHABLE',
        message: 'Não foi possível comunicar com o servidor da Orbyze.',
      }),
      {
        status: 502,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
        },
      },
    );
  }

  const responseHeaders = new Headers();
  const setCookies =
    typeof upstreamResponse.headers.getSetCookie === 'function'
      ? upstreamResponse.headers.getSetCookie()
      : [];
  const upstreamCacheControl = upstreamResponse.headers.get('cache-control');
  const canForwardPublicCache =
    (method === 'GET' || method === 'HEAD') &&
    setCookies.length === 0 &&
    upstreamCacheControl !== null &&
    upstreamCacheControl.includes('public');

  responseHeaders.set('cache-control', canForwardPublicCache ? upstreamCacheControl : 'no-store');

  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstreamResponse.headers.get(name);
    if (value !== null) {
      responseHeaders.set(name, value);
    }
  }

  for (const cookie of setCookies) {
    responseHeaders.append('set-cookie', cookie);
  }

  const isNullBodyStatus =
    upstreamResponse.status === 204 ||
    upstreamResponse.status === 205 ||
    upstreamResponse.status === 304;
  const responseBody = isNullBodyStatus ? null : await upstreamResponse.arrayBuffer();
  return new Response(responseBody, {
    status: upstreamResponse.status,
    headers: responseHeaders,
  });
}
