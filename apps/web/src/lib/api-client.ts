import {
  createOrbyzePublicClient,
  type ApiCallResult,
  type ConceptDetailResponse,
  type ConceptGraphQuery,
  type ConceptGraphResponse,
  type HealthCheckResult,
  type HealthLiveResponse,
  type HealthReadyResponse,
  type ListPublishedArticlesQuery,
  type ListPublishedArticlesResponse,
  type PublishedArticleDetail,
} from '@orbyze/contracts';
import { loadWebEnv } from '@/config/env';

export function resolveInternalApiUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  return loadWebEnv(env).API_INTERNAL_URL.replace(/\/+$/, '');
}

export async function fetchApiLiveStatus(
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  } = {},
): Promise<{ targetUrl: string; result: HealthCheckResult<HealthLiveResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2000,
  });

  const result = await client.getHealthLive();
  return { targetUrl, result };
}

export async function fetchApiReadyStatus(
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  } = {},
): Promise<{ targetUrl: string; result: HealthCheckResult<HealthReadyResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2000,
  });

  const result = await client.getHealthReady();
  return { targetUrl, result };
}

export async function fetchPublishedArticles(
  query: ListPublishedArticlesQuery = {},
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<ListPublishedArticlesResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2000,
  });

  const result = await client.listPublishedArticles(query, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchPublishedArticleBySlug(
  slug: string,
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<PublishedArticleDetail> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2000,
  });

  const result = await client.getPublishedArticleBySlug(slug, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchConceptGraph(
  query: ConceptGraphQuery = { view: 'graph' },
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<ConceptGraphResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2000,
  });

  const result = await client.getConceptGraph(query, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchConceptBySlug(
  slug: string,
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<ConceptDetailResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2000,
  });

  const result = await client.getConceptBySlug(slug, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}
