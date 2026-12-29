import 'reflect-metadata';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { INestApplication, LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { toNodeHandler } from 'better-auth/node';
import express from 'express';
import { AppModule } from './app.module.js';
import { ApiExceptionFilter } from './common/api-exception.filter.js';
import {
  RequestContextMiddleware,
  type RequestWithContext,
  type ResponseWithContext,
  type StructuredLogWriter,
} from './common/request-context.middleware.js';
import { loadApiEnv, type ApiEnv } from './config/env.js';
import { createPublicCacheAndCdnMiddleware } from './common/cache/cdn-cache.middleware.js';
import { RedisCacheService } from './common/cache/redis-cache.service.js';
import type { HealthProbes } from './health/dependencies.service.js';
import type { CommentRateLimiter } from './modules/community/application/rate-limiter.port.js';
import type { CommunityRepository } from './modules/community/application/comment-repository.port.js';
import type { ReportReader } from './modules/community/application/report-reader.port.js';
import type { ToolCatalogReader } from './modules/catalog/application/tool-catalog-reader.port.js';
import type { ArticleDraftWriter } from './modules/editorial/application/article-draft-writer.port.js';
import type { ArticleReader } from './modules/editorial/application/article-reader.port.js';
import type {
  ConceptGraphReader,
  ConceptGraphWriter,
} from './modules/editorial/application/concept-graph.port.js';
import type {
  EditorialAdminRepository,
  EditorialEventProcessor,
  WebRevalidationPort,
} from './modules/editorial/application/editorial-admin.port.js';
import type {
  AuthSessionResolver,
  IdentityRepository,
  MailSender,
} from './modules/identity/application/identity-repository.port.js';
import type { ExerciseRepository } from './modules/learning/application/exercise-repository.port.js';
import type {
  GuideReader,
  LearningProgressReader,
} from './modules/learning/application/guide-reader.port.js';
import type { RadarSourceRepository } from './modules/radar/application/radar-source.port.js';
import type {
  RadarEditorialContentPort,
  RadarEditorialReviewRepository,
} from './modules/radar/application/radar-editorial-review.port.js';
import type {
  RadarTriageAiClient,
  RadarTriageRepository,
} from './modules/radar/application/radar-triage.port.js';
import { BetterAuthService } from './modules/identity/infrastructure/better-auth.service.js';

export interface CreateAppOptions {
  logger?: LogLevel[] | false;
  env?: ApiEnv;
  probes?: HealthProbes;
  articleReader?: ArticleReader;
  articleDraftWriter?: ArticleDraftWriter;
  conceptGraphReader?: ConceptGraphReader;
  conceptGraphWriter?: ConceptGraphWriter;
  editorialAdminRepository?: EditorialAdminRepository;
  editorialEventProcessor?: EditorialEventProcessor;
  webRevalidationPort?: WebRevalidationPort;
  toolCatalogReader?: ToolCatalogReader;
  reportReader?: ReportReader;
  communityRepository?: CommunityRepository;
  commentRateLimiter?: CommentRateLimiter;
  exerciseRepository?: ExerciseRepository;
  guideReader?: GuideReader;
  learningProgressReader?: LearningProgressReader;
  mailSender?: MailSender;
  identityRepository?: IdentityRepository;
  sessionResolver?: AuthSessionResolver;
  radarSourceRepository?: RadarSourceRepository;
  radarTriageRepository?: RadarTriageRepository;
  radarTriageAiClient?: RadarTriageAiClient;
  radarEditorialReviewRepository?: RadarEditorialReviewRepository;
  radarEditorialContentPort?: RadarEditorialContentPort;
  logWriter?: StructuredLogWriter;
}

function normalizeOrigin(raw: string): string | null {
  try {
    return new URL(raw).origin.toLowerCase();
  } catch {
    return null;
  }
}

export async function createApp(options: CreateAppOptions = {}): Promise<INestApplication> {
  const env = options.env ?? loadApiEnv();
  const allowedOrigins = new Set(
    env.AUTH_TRUSTED_ORIGINS.map((origin) => normalizeOrigin(origin)).filter(
      (origin): origin is string => origin !== null,
    ),
  );

  const app = await NestFactory.create(
    AppModule.register({
      env,
      probes: options.probes,
      articleReader: options.articleReader,
      articleDraftWriter: options.articleDraftWriter,
      conceptGraphReader: options.conceptGraphReader,
      conceptGraphWriter: options.conceptGraphWriter,
      editorialAdminRepository: options.editorialAdminRepository,
      editorialEventProcessor: options.editorialEventProcessor,
      webRevalidationPort: options.webRevalidationPort,
      toolCatalogReader: options.toolCatalogReader,
      reportReader: options.reportReader,
      communityRepository: options.communityRepository,
      commentRateLimiter: options.commentRateLimiter,
      exerciseRepository: options.exerciseRepository,
      guideReader: options.guideReader,
      learningProgressReader: options.learningProgressReader,
      mailSender: options.mailSender,
      identityRepository: options.identityRepository,
      sessionResolver: options.sessionResolver,
      radarSourceRepository: options.radarSourceRepository,
      radarTriageRepository: options.radarTriageRepository,
      radarTriageAiClient: options.radarTriageAiClient,
      radarEditorialReviewRepository: options.radarEditorialReviewRepository,
      radarEditorialContentPort: options.radarEditorialContentPort,
    }),
    {
      bodyParser: false,
      logger: options.logger ?? ['error', 'warn', 'log'],
      cors: {
        origin: (origin, callback) => {
          if (!origin) {
            callback(null, true);
            return;
          }
          const normalized = normalizeOrigin(origin);
          if (normalized && allowedOrigins.has(normalized)) {
            callback(null, true);
            return;
          }
          callback(null, false);
        },
        credentials: true,
        methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'Idempotency-Key'],
        exposedHeaders: ['x-request-id', 'retry-after', 'x-retry-after'],
      },
    },
  );

  const requestContextMiddleware = new RequestContextMiddleware(options.logWriter);
  const betterAuthService = app.get(BetterAuthService);
  const betterAuthNodeHandler = toNodeHandler(betterAuthService.auth);
  const jsonParser = express.json({ limit: '1mb' });
  const urlEncodedParser = express.urlencoded({ extended: true, limit: '1mb' });

  app.use((req: RequestWithContext, res: ResponseWithContext, next: () => void) => {
    requestContextMiddleware.use(req, res, next);
  });

  const httpCache = new RedisCacheService({
    enabled: env.CACHE_ENABLED && env.NODE_ENV !== 'test',
    redisUrl: env.REDIS_URL,
    keyPrefix: env.REDIS_KEY_PREFIX,
    defaultTtlSeconds: env.CACHE_TTL_SECONDS,
  });
  app.use(createPublicCacheAndCdnMiddleware(httpCache));

  // Monta o manipulador oficial do Better Auth em /api/auth antes do body-parser JSON do Express.
  app.use(
    (req: IncomingMessage & { originalUrl?: string }, res: ServerResponse, next: () => void) => {
      const rawPath = (req.originalUrl ?? req.url ?? '').split('?')[0] ?? '';
      if (rawPath === '/api/auth' || rawPath.startsWith('/api/auth/')) {
        if (req.originalUrl && req.url !== req.originalUrl) {
          req.url = req.originalUrl;
        }
        void betterAuthNodeHandler(req, res).catch((err: unknown) => {
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('content-type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                code: 'AUTH_HANDLER_ERROR',
                message: 'Erro interno no manipulador de autenticação.',
              }),
            );
          } else {
            res.end();
          }
          if (process.env.NODE_ENV !== 'test') {
            console.error(
              '[better-auth] erro inesperado:',
              err instanceof Error ? err.message : err,
            );
          }
        });
        return;
      }

      jsonParser(req as express.Request, res as express.Response, (jsonErr?: unknown) => {
        if (jsonErr) {
          if (!res.headersSent) {
            res.statusCode = 400;
            res.setHeader('content-type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                code: 'INVALID_JSON',
                message: 'Corpo JSON inválido.',
                requestId: (req as unknown as RequestWithContext).requestId ?? 'unknown',
              }),
            );
          }
          return;
        }
        urlEncodedParser(req as express.Request, res as express.Response, next);
      });
    },
  );

  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
  return app;
}
