import { z } from 'zod';
import type { components, operations, paths } from './generated/api-schema';

export const CONTRACTS_VERSION = '0.5.0';

export type OpenApiPaths = paths;
export type OpenApiComponents = components;
export type OpenApiOperations = operations;

export type PublishedArticleItem = components['schemas']['PublishedArticleItemDto'];
export type PublishedArticleDetail = components['schemas']['PublishedArticleDetailDto'];
export type ArticleSource = components['schemas']['ArticleSourceDto'];
export type ArticleSections = components['schemas']['ArticleSectionsDto'];
export type ArticleRelatedLink = components['schemas']['ArticleRelatedLinkDto'];
export type ArticlePrimaryAction = components['schemas']['ArticlePrimaryActionDto'];
export type ListPublishedArticlesResponse =
  components['schemas']['ListPublishedArticlesResponseDto'];
export type ApiFieldError = components['schemas']['ApiFieldErrorDto'];
export type ApiErrorResponse = components['schemas']['ApiErrorResponseDto'];
export type ListPublishedArticlesQuery = NonNullable<
  operations['listPublishedArticles']['parameters']['query']
>;

export const ARTICLE_TYPE_VALUES = ['news', 'analysis', 'editorial_guide'] as const;
export type ArticleType = (typeof ARTICLE_TYPE_VALUES)[number];
export type CurrentUserProfile = components['schemas']['CurrentUserProfileDto'];
export type UpdateDisplayNameRequest = components['schemas']['UpdateDisplayNameRequestDto'];
export type PublicAuthConfig = components['schemas']['PublicAuthConfigDto'];
export type ReplaceUserRolesRequest = components['schemas']['ReplaceUserRolesRequestDto'];
export type ReplaceUserRolesResponse = components['schemas']['ReplaceUserRolesResponseDto'];
export type CreateArticleDraftRequest = components['schemas']['CreateArticleDraftRequestDto'];
export type CreatedArticleDraftResponse = components['schemas']['CreatedArticleDraftResponseDto'];
export type ListModerationReportsResponse =
  components['schemas']['ListModerationReportsResponseDto'];
export type ConceptGraphNode = components['schemas']['ConceptGraphNodeDto'];
export type ConceptGraphEdge = components['schemas']['ConceptGraphEdgeDto'];
export type ConceptGraphResponse = components['schemas']['ConceptGraphResponseDto'];
export type ConceptDetailResponse = components['schemas']['ConceptDetailResponseDto'];
export type ConceptContextInspector = components['schemas']['ConceptContextInspectorDto'];
export type ConceptRagStep = components['schemas']['ConceptRagStepDto'];
export type ConceptRelatedLink = components['schemas']['RelatedConceptLinkDto'];
export type AddConceptEdgeRequest = components['schemas']['AddConceptEdgeRequestDto'];
export type AddedConceptEdgeResponse = components['schemas']['AddedConceptEdgeResponseDto'];
export type ConceptGraphQuery = NonNullable<operations['getConceptGraph']['parameters']['query']>;

export const USER_ROLE_VALUES = ['member', 'editor', 'moderator', 'admin'] as const;
export type UserRole = (typeof USER_ROLE_VALUES)[number];

export const healthLiveResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string().min(1),
});

export type HealthLiveResponse = z.infer<typeof healthLiveResponseSchema>;

export const healthReadyOkSchema = z.object({
  status: z.literal('ok'),
  database: z.literal('up'),
  queue: z.literal('up'),
});

export const healthReadyDegradedSchema = z.object({
  status: z.literal('degraded'),
  database: z.literal('up'),
  queue: z.literal('down'),
});

export const healthReadyUnavailableSchema = z.object({
  status: z.literal('unavailable'),
  database: z.literal('down'),
});

export const healthReadyResponseSchema = z.union([
  healthReadyOkSchema,
  healthReadyDegradedSchema,
  healthReadyUnavailableSchema,
]);

export type HealthReadyResponse = z.infer<typeof healthReadyResponseSchema>;

export const queueUnavailableErrorSchema = z.object({
  code: z.literal('QUEUE_UNAVAILABLE'),
  retryable: z.literal(true),
});

export type QueueUnavailableError = z.infer<typeof queueUnavailableErrorSchema>;

export const conceptNodePositionSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const conceptGraphNodeSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  topic: z.string().nullable(),
  aliases: z.array(z.string()),
  normalizedAliases: z.array(z.string()),
  position: conceptNodePositionSchema,
  prerequisiteCount: z.number().int().min(0),
  nextGuideSlug: z.string().nullable(),
  hasPublishedGuide: z.boolean(),
});

export const conceptGraphEdgeSchema = z.object({
  id: z.string().min(1),
  fromId: z.string().min(1),
  toId: z.string().min(1),
  fromSlug: z.string().min(1),
  toSlug: z.string().min(1),
  kind: z.enum(['PREREQUISITE', 'RELATED']),
  label: z.string().nullable(),
});

export const conceptGraphResponseSchema = z.object({
  graphVersion: z.string().min(1),
  connected: z.boolean(),
  totalNodes: z.number().int().min(0),
  matchedSlugs: z.array(z.string()),
  nodes: z.array(conceptGraphNodeSchema),
  edges: z.array(conceptGraphEdgeSchema),
});

export const relatedConceptLinkSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  label: z.string().nullable(),
});

export const conceptDetailResponseSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  topic: z.string().nullable(),
  graphVersion: z.string().min(1),
  definition: z.string(),
  definitionsByLevel: z.object({
    beginner: z.string(),
    pro: z.string(),
    dev: z.string(),
  }),
  example: z.string(),
  limits: z.string(),
  aliases: z.array(z.string()),
  normalizedAliases: z.array(z.string()),
  prerequisites: z.array(relatedConceptLinkSchema),
  dependents: z.array(relatedConceptLinkSchema),
  related: z.array(relatedConceptLinkSchema),
  relatedArticles: z.array(
    z.object({
      slug: z.string().min(1),
      title: z.string().min(1),
      href: z.string().min(1),
    }),
  ),
  nextGuide: z
    .object({
      slug: z.string().min(1),
      title: z.string().min(1),
      href: z.string().min(1),
      published: z.boolean(),
    })
    .nullable(),
  contextInspector: z
    .object({
      heading: z.string().min(1),
      sourceTitle: z.string().min(1),
      sourceExcerpt: z.string().min(1),
      unanswerableQuestion: z.string().min(1),
      expectedBehavior: z.string().min(1),
    })
    .nullable(),
  ragPipeline: z.array(
    z.object({
      step: z.number().int(),
      title: z.string().min(1),
      question: z.string().min(1),
      description: z.string().min(1),
    }),
  ),
});

export const apiFieldErrorSchema = z.object({
  field: z.string().min(1),
  message: z.string().min(1),
});

export const apiErrorResponseSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  requestId: z.string().min(1),
  details: z.array(apiFieldErrorSchema).optional(),
});

export const articleTypeSchema = z.enum(ARTICLE_TYPE_VALUES);

export const publishedArticleItemSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  type: articleTypeSchema,
  featured: z.boolean(),
  title: z.string().min(1),
  summary: z.string().nullable(),
  topic: z.string().nullable(),
  readingMinutes: z.number().nullable(),
  eventDate: z.string().datetime({ offset: true }).nullable(),
  publishedAt: z.string().datetime({ offset: true }),
  reviewedAt: z.string().datetime({ offset: true }).nullable(),
});

export const articleSourceSchema = z.object({
  label: z.string().min(1),
  url: z.string().min(1),
  claim: z.string(),
  publishedAt: z.string().nullable(),
  accessedAt: z.string().nullable(),
  kind: z.enum(['primary', 'documentation', 'observation']),
});

export const articleSectionsSchema = z.object({
  context: z.string(),
  change: z.string(),
  practicalEffect: z.string(),
  limits: z.string(),
  suggestedTest: z.string(),
});

export const articleRelatedLinkSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().nullable(),
});

export const articlePrimaryActionSchema = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
});

export const publishedArticleDetailSchema = publishedArticleItemSchema.extend({
  authorName: z.string().min(1),
  twoSentenceSynthesis: z.string(),
  bodyMarkdown: z.string(),
  sections: articleSectionsSchema,
  sources: z.array(articleSourceSchema),
  discussionPrompt: z.string(),
  primaryAction: articlePrimaryActionSchema,
  concept: articleRelatedLinkSchema.nullable(),
  guide: articleRelatedLinkSchema.nullable(),
  isFictional: z.boolean(),
});

export const listPublishedArticlesResponseSchema = z.object({
  items: z.array(publishedArticleItemSchema),
  nextCursor: z.string().nullable(),
});

export const userRoleSchema = z.enum(USER_ROLE_VALUES);

export const currentUserProfileSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  roles: z.array(userRoleSchema),
  emailVerified: z.boolean(),
  emailMasked: z.string().min(1),
});

export const publicAuthConfigSchema = z.object({
  googleEnabled: z.boolean(),
  verificationResendCooldownSeconds: z.number().int().min(0),
});

export interface OrbyzePublicClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export type FetchCredentialsMode = 'omit' | 'same-origin' | 'include';

export interface RequestCallOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  credentials?: FetchCredentialsMode;
}

export interface HealthCheckResult<TData = HealthLiveResponse> {
  reachable: boolean;
  httpStatus: number | null;
  data: TData | null;
  error: string | null;
}

export type ApiCallResult<TData> =
  | {
      ok: true;
      httpStatus: number;
      requestId: string | null;
      data: TData;
      error: null;
      errorMessage: null;
    }
  | {
      ok: false;
      httpStatus: number | null;
      requestId: string | null;
      data: null;
      error: ApiErrorResponse | null;
      errorMessage: string;
    };

function normalizeRequestOptions(input?: AbortSignal | RequestCallOptions): RequestCallOptions {
  if (!input) {
    return {};
  }
  if (typeof AbortSignal !== 'undefined' && input instanceof AbortSignal) {
    return { signal: input };
  }
  return input as RequestCallOptions;
}

async function performJsonGet<TData>(
  url: string,
  schema: z.ZodType<TData>,
  fetchFn: typeof fetch,
  timeoutMs: number,
  headers: Record<string, string>,
  signal?: AbortSignal,
): Promise<HealthCheckResult<TData>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      return {
        reachable: false,
        httpStatus: null,
        data: null,
        error: 'Requisição cancelada antes do envio.',
      };
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        ...headers,
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      return {
        reachable: true,
        httpStatus: response.status,
        data: null,
        error: `Resposta HTTP sem corpo JSON (${response.status}).`,
      };
    }

    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      return {
        reachable: true,
        httpStatus: response.status,
        data: null,
        error: `Contrato de saúde inválido na resposta (${response.status}).`,
      };
    }

    return {
      reachable: true,
      httpStatus: response.status,
      data: parsed.data,
      error: response.ok ? null : `Serviço reportou indisponibilidade (${response.status}).`,
    };
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? `Tempo limite excedido (${timeoutMs} ms).`
        : 'Serviço inacessível no endereço configurado.';

    return {
      reachable: false,
      httpStatus: null,
      data: null,
      error: message,
    };
  } finally {
    clearTimeout(timer);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function performApiRequest<TData>(
  url: string,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  schema: z.ZodType<TData>,
  fetchFn: typeof fetch,
  timeoutMs: number,
  headers: Record<string, string>,
  options: {
    body?: unknown;
    signal?: AbortSignal;
    credentials?: FetchCredentialsMode;
  } = {},
): Promise<ApiCallResult<TData>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      return {
        ok: false,
        httpStatus: null,
        requestId: null,
        data: null,
        error: null,
        errorMessage: 'Requisição cancelada antes do envio.',
      };
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const requestHeaders: Record<string, string> = {
      accept: 'application/json',
      ...headers,
    };
    let serializedBody: string | undefined;
    if (options.body !== undefined) {
      requestHeaders['content-type'] = 'application/json';
      serializedBody = JSON.stringify(options.body);
    }

    const response = await fetchFn(url, {
      method,
      headers: requestHeaders,
      body: serializedBody,
      cache: 'no-store',
      credentials: options.credentials,
      signal: controller.signal,
    });

    const headerRequestId = response.headers?.get?.('x-request-id') ?? null;
    const rawBody = await response.text();
    let parsedJson: unknown = null;
    let isJson = false;

    if (rawBody.trim().length > 0) {
      try {
        parsedJson = JSON.parse(rawBody);
        isJson = true;
      } catch {
        isJson = false;
      }
    }

    if (!response.ok) {
      if (isJson) {
        const parsedError = apiErrorResponseSchema.safeParse(parsedJson);
        if (parsedError.success) {
          return {
            ok: false,
            httpStatus: response.status,
            requestId: parsedError.data.requestId ?? headerRequestId,
            data: null,
            error: parsedError.data,
            errorMessage: parsedError.data.message,
          };
        }
      }

      return {
        ok: false,
        httpStatus: response.status,
        requestId: headerRequestId,
        data: null,
        error: null,
        errorMessage: `Resposta de erro HTTP ${response.status} sem corpo JSON estruturado.`,
      };
    }

    if (!isJson) {
      return {
        ok: false,
        httpStatus: response.status,
        requestId: headerRequestId,
        data: null,
        error: null,
        errorMessage: `Resposta HTTP ${response.status} sem corpo JSON válido.`,
      };
    }

    const parsedData = schema.safeParse(parsedJson);
    if (!parsedData.success) {
      return {
        ok: false,
        httpStatus: response.status,
        requestId: headerRequestId,
        data: null,
        error: null,
        errorMessage: `Resposta HTTP ${response.status} fora do contrato OpenAPI esperado.`,
      };
    }

    return {
      ok: true,
      httpStatus: response.status,
      requestId: headerRequestId,
      data: parsedData.data,
      error: null,
      errorMessage: null,
    };
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? options.signal?.aborted
          ? 'Requisição cancelada pelo chamador.'
          : `Tempo limite excedido (${timeoutMs} ms).`
        : 'Serviço inacessível no endereço configurado.';

    return {
      ok: false,
      httpStatus: null,
      requestId: null,
      data: null,
      error: null,
      errorMessage: message,
    };
  } finally {
    clearTimeout(timer);
    if (options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function createOrbyzePublicClient(options: OrbyzePublicClientOptions) {
  const normalizedBaseUrl = options.baseUrl.replace(/\/+$/, '');
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 2000;
  const defaultHeaders = options.headers ?? {};

  return {
    baseUrl: normalizedBaseUrl,

    getHealthLive(
      callOptions?: AbortSignal | RequestCallOptions,
    ): Promise<HealthCheckResult<HealthLiveResponse>> {
      const normalized = normalizeRequestOptions(callOptions);
      return performJsonGet(
        `${normalizedBaseUrl}/health/live`,
        healthLiveResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...normalized.headers },
        normalized.signal,
      );
    },

    getHealthReady(
      callOptions?: AbortSignal | RequestCallOptions,
    ): Promise<HealthCheckResult<HealthReadyResponse>> {
      const normalized = normalizeRequestOptions(callOptions);
      return performJsonGet(
        `${normalizedBaseUrl}/health/ready`,
        healthReadyResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...normalized.headers },
        normalized.signal,
      );
    },

    listPublishedArticles(
      query: ListPublishedArticlesQuery = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ListPublishedArticlesResponse>> {
      const searchParams = new URLSearchParams();
      if (query.limit !== undefined) {
        searchParams.set('limit', String(query.limit));
      }
      if (query.topic !== undefined && query.topic !== '') {
        searchParams.set('topic', query.topic);
      }
      if (query.type !== undefined) {
        searchParams.set('type', query.type);
      }
      if (query.cursor !== undefined && query.cursor !== '') {
        searchParams.set('cursor', query.cursor);
      }
      const queryString = searchParams.toString();
      const url = queryString
        ? `${normalizedBaseUrl}/api/v1/articles?${queryString}`
        : `${normalizedBaseUrl}/api/v1/articles`;

      return performApiRequest<ListPublishedArticlesResponse>(
        url,
        'GET',
        listPublishedArticlesResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getPublishedArticleBySlug(
      slug: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublishedArticleDetail>> {
      return performApiRequest<PublishedArticleDetail>(
        `${normalizedBaseUrl}/api/v1/articles/${encodeURIComponent(slug)}`,
        'GET',
        publishedArticleDetailSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getPublicAuthConfig(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<PublicAuthConfig>> {
      return performApiRequest<PublicAuthConfig>(
        `${normalizedBaseUrl}/api/v1/auth/config`,
        'GET',
        publicAuthConfigSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getCurrentProfile(
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<CurrentUserProfile>> {
      return performApiRequest<CurrentUserProfile>(
        `${normalizedBaseUrl}/api/v1/me`,
        'GET',
        currentUserProfileSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    updateCurrentDisplayName(
      payload: UpdateDisplayNameRequest,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<CurrentUserProfile>> {
      return performApiRequest<CurrentUserProfile>(
        `${normalizedBaseUrl}/api/v1/me`,
        'PATCH',
        currentUserProfileSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        {
          body: payload,
          signal: callOptions?.signal,
          credentials: callOptions?.credentials,
        },
      );
    },

    getConceptGraph(
      query: ConceptGraphQuery = {},
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ConceptGraphResponse>> {
      const searchParams = new URLSearchParams();
      searchParams.set('view', query.view ?? 'graph');
      if (query.focus) {
        searchParams.set('focus', query.focus);
      }
      if (query.depth !== undefined) {
        searchParams.set('depth', String(query.depth));
      }
      if (query.q) {
        searchParams.set('q', query.q);
      }
      return performApiRequest<ConceptGraphResponse>(
        `${normalizedBaseUrl}/api/v1/concepts?${searchParams.toString()}`,
        'GET',
        conceptGraphResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },

    getConceptBySlug(
      slug: string,
      callOptions?: RequestCallOptions,
    ): Promise<ApiCallResult<ConceptDetailResponse>> {
      return performApiRequest<ConceptDetailResponse>(
        `${normalizedBaseUrl}/api/v1/concepts/${encodeURIComponent(slug)}`,
        'GET',
        conceptDetailResponseSchema,
        fetchFn,
        timeoutMs,
        { ...defaultHeaders, ...callOptions?.headers },
        { signal: callOptions?.signal, credentials: callOptions?.credentials },
      );
    },
  };
}
