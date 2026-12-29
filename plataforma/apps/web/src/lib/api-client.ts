import {
  createOrbyzePublicClient,
  type ApiCallResult,
  type ArticleCommentsResponse,
  type CommentThreadResponse,
  type ConceptDetailResponse,
  type ConceptGraphQuery,
  type ConceptGraphResponse,
  type GetPublicNewsSelectionQuery,
  type GuideDetailResponse,
  type HealthCheckResult,
  type HealthLiveResponse,
  type HealthReadyResponse,
  type HubDiscussionsResponse,
  type ListPublishedArticlesQuery,
  type ListPublishedArticlesResponse,
  type ListPublishedGuidesResponse,
  type MeLearningProgressResponse,
  type PublicHomeNewsResponse,
  type PublicNewsSelectionResponse,
  type PublishedArticleDetail,
  type UnifiedSearchQuery,
  type UnifiedSearchResponse,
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

export async function fetchPublishedGuides(
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<ListPublishedGuidesResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2000,
  });

  const result = await client.listPublishedGuides({
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchPublishedGuideBySlug(
  slug: string,
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<GuideDetailResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2000,
  });

  const result = await client.getPublishedGuideBySlug(slug, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchMyLearningProgress(
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<MeLearningProgressResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2000,
  });

  const result = await client.getMyLearningProgress({
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchUnifiedSearch(
  query: UnifiedSearchQuery = {},
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<UnifiedSearchResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2500,
  });

  const result = await client.searchPublishedContent(query, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchHubDiscussions(
  query: { limit?: number; cursor?: string } = {},
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<HubDiscussionsResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2500,
  });

  const result = await client.listHubDiscussions(query, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchArticleComments(
  articleIdOrSlug: string,
  query: { limit?: number; cursor?: string } = {},
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<ArticleCommentsResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2500,
  });

  const result = await client.listArticleComments(articleIdOrSlug, query, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchCommentById(
  commentId: string,
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<CommentThreadResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2500,
  });

  const result = await client.getCommentById(commentId, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchPublicNewsSelection(
  query: GetPublicNewsSelectionQuery = {},
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<PublicNewsSelectionResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2500,
  });

  const result = await client.getPublicNewsSelection(query, {
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}

export async function fetchPublicHomeNews(
  options: {
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<{ targetUrl: string; result: ApiCallResult<PublicHomeNewsResponse> }> {
  const targetUrl = (options.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, '');
  const client = createOrbyzePublicClient({
    baseUrl: targetUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs ?? 2500,
  });

  const result = await client.getPublicHomeNews({
    headers: options.headers,
    signal: options.signal,
  });

  return { targetUrl, result };
}
