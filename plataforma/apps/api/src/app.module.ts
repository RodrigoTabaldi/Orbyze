import { type DynamicModule, Module } from '@nestjs/common';
import type { ApiEnv } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import type { HealthProbes } from './health/dependencies.service.js';
import { HealthModule } from './health/health.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import type { ToolCatalogReader } from './modules/catalog/application/tool-catalog-reader.port.js';
import type { CommentRateLimiter } from './modules/community/application/rate-limiter.port.js';
import type { CommunityRepository } from './modules/community/application/comment-repository.port.js';
import type { ReportReader } from './modules/community/application/report-reader.port.js';
import { CommunityModule } from './modules/community/community.module.js';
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
import { EditorialModule } from './modules/editorial/editorial.module.js';
import type {
  AuthSessionResolver,
  IdentityRepository,
  MailSender,
} from './modules/identity/application/identity-repository.port.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { LearningModule } from './modules/learning/learning.module.js';
import type { ExerciseRepository } from './modules/learning/application/exercise-repository.port.js';
import type {
  GuideReader,
  LearningProgressReader,
} from './modules/learning/application/guide-reader.port.js';
import { MetricsModule } from './modules/metrics/metrics.module.js';
import type {
  RadarCollectionRepository,
  RadarQueueProducer,
} from './modules/radar/application/radar-collection.port.js';
import type { RadarSourceRepository } from './modules/radar/application/radar-source.port.js';
import type {
  RadarTriageAiClient,
  RadarTriageRepository,
} from './modules/radar/application/radar-triage.port.js';
import type {
  RadarEditorialContentPort,
  RadarEditorialReviewRepository,
} from './modules/radar/application/radar-editorial-review.port.js';
import { RadarModule } from './modules/radar/radar.module.js';

export interface AppModuleOptions {
  env: ApiEnv;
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
  radarCollectionRepository?: RadarCollectionRepository;
  radarQueueProducer?: RadarQueueProducer;
  radarTriageRepository?: RadarTriageRepository;
  radarTriageAiClient?: RadarTriageAiClient;
  radarEditorialReviewRepository?: RadarEditorialReviewRepository;
  radarEditorialContentPort?: RadarEditorialContentPort;
}

@Module({})
export class AppModule {
  static register(options: AppModuleOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        DatabaseModule.register({
          databaseUrl: options.env.DATABASE_URL,
          readDatabaseUrl: options.env.DATABASE_READ_URL,
          aiDatabaseUrl: options.env.DATABASE_AI_URL,
          connectionLimit: options.env.PRISMA_CONNECTION_LIMIT,
          poolTimeoutSeconds: options.env.PRISMA_POOL_TIMEOUT_SECONDS,
        }),
        HealthModule.register({
          env: options.env,
          probes: options.probes,
        }),
        IdentityModule.register({
          env: options.env,
          mailSender: options.mailSender,
          identityRepository: options.identityRepository,
          sessionResolver: options.sessionResolver,
        }),
        EditorialModule.register({
          articleReader: options.articleReader,
          articleDraftWriter: options.articleDraftWriter,
          conceptGraphReader: options.conceptGraphReader,
          conceptGraphWriter: options.conceptGraphWriter,
          editorialAdminRepository: options.editorialAdminRepository,
          editorialEventProcessor: options.editorialEventProcessor,
          webRevalidationPort: options.webRevalidationPort,
          webBaseUrl: options.env.APP_PUBLIC_URL,
          authSecret: options.env.AUTH_SECRET,
          enableWebRevalidation: options.env.NODE_ENV !== 'test',
          workerSecret: options.env.WORKER_INTERNAL_SECRET,
          radarSelectionRefreshMinutes: options.env.RADAR_SELECTION_REFRESH_MINUTES,
        }),
        LearningModule.register({
          env: options.env,
          exerciseRepository: options.exerciseRepository,
          guideReader: options.guideReader,
          learningProgressReader: options.learningProgressReader,
        }),
        CatalogModule.register({
          toolCatalogReader: options.toolCatalogReader,
        }),
        CommunityModule.register({
          env: options.env,
          reportReader: options.reportReader,
          communityRepository: options.communityRepository,
          commentRateLimiter: options.commentRateLimiter,
        }),
        MetricsModule.register(options.env.METRICS_TIME_ZONE),
        RadarModule.register({
          radarSourceRepository: options.radarSourceRepository,
          radarCollectionRepository: options.radarCollectionRepository,
          radarQueueProducer: options.radarQueueProducer,
          radarTriageRepository: options.radarTriageRepository,
          radarTriageAiClient: options.radarTriageAiClient,
          radarEditorialReviewRepository: options.radarEditorialReviewRepository,
          radarEditorialContentPort: options.radarEditorialContentPort,
          aiEnv: options.env,
          workerSecret: options.env.WORKER_INTERNAL_SECRET,
        }),
      ],
    };
  }
}
