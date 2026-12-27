import { type DynamicModule, Module } from '@nestjs/common';
import type { ApiEnv } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import type { HealthProbes } from './health/dependencies.service.js';
import { HealthModule } from './health/health.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import type { ReportReader } from './modules/community/application/report-reader.port.js';
import { CommunityModule } from './modules/community/community.module.js';
import type { ArticleDraftWriter } from './modules/editorial/application/article-draft-writer.port.js';
import type { ArticleReader } from './modules/editorial/application/article-reader.port.js';
import type {
  ConceptGraphReader,
  ConceptGraphWriter,
} from './modules/editorial/application/concept-graph.port.js';
import { EditorialModule } from './modules/editorial/editorial.module.js';
import type {
  AuthSessionResolver,
  IdentityRepository,
  MailSender,
} from './modules/identity/application/identity-repository.port.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { LearningModule } from './modules/learning/learning.module.js';
import { MetricsModule } from './modules/metrics/metrics.module.js';

export interface AppModuleOptions {
  env: ApiEnv;
  probes?: HealthProbes;
  articleReader?: ArticleReader;
  articleDraftWriter?: ArticleDraftWriter;
  conceptGraphReader?: ConceptGraphReader;
  conceptGraphWriter?: ConceptGraphWriter;
  reportReader?: ReportReader;
  mailSender?: MailSender;
  identityRepository?: IdentityRepository;
  sessionResolver?: AuthSessionResolver;
}

@Module({})
export class AppModule {
  static register(options: AppModuleOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        DatabaseModule.register(options.env.DATABASE_URL),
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
        }),
        LearningModule,
        CatalogModule,
        CommunityModule.register({
          reportReader: options.reportReader,
        }),
        MetricsModule,
      ],
    };
  }
}
