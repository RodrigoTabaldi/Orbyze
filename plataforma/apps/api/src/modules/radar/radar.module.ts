import { type DynamicModule, Module } from '@nestjs/common';
import {
  RADAR_COLLECTION_REPOSITORY_TOKEN,
  RADAR_QUEUE_PRODUCER_TOKEN,
  type RadarCollectionRepository,
  type RadarQueueProducer,
} from './application/radar-collection.port.js';
import { RadarCollectionUseCases } from './application/radar-collection.use-cases.js';
import {
  RADAR_EDITORIAL_CONTENT_PORT_TOKEN,
  RADAR_EDITORIAL_REVIEW_REPOSITORY_TOKEN,
  type RadarEditorialContentPort,
  type RadarEditorialReviewRepository,
} from './application/radar-editorial-review.port.js';
import { RadarEditorialReviewUseCases } from './application/radar-editorial-review.use-cases.js';
import {
  RADAR_SOURCE_REPOSITORY_TOKEN,
  type RadarSourceRepository,
} from './application/radar-source.port.js';
import { RadarSourceUseCases } from './application/radar-source.use-cases.js';
import {
  RADAR_TRIAGE_AI_CLIENT_TOKEN,
  RADAR_TRIAGE_REPOSITORY_TOKEN,
  type RadarTriageAiClient,
  type RadarTriageRepository,
} from './application/radar-triage.port.js';
import { RadarTriageUseCases } from './application/radar-triage.use-cases.js';
import type { ApiEnv } from '../../config/env.js';
import { BullmqRadarQueueProducer } from './infrastructure/bullmq-radar-queue.producer.js';
import { EditorialWorkflowContentAdapter } from './infrastructure/editorial-workflow-content.adapter.js';
import {
  HttpRadarTriageAiClient,
  RADAR_AI_ENV_TOKEN,
} from './infrastructure/http-radar-triage-ai.client.js';
import { PrismaRadarCollectionRepository } from './infrastructure/prisma-radar-collection.repository.js';
import { PrismaRadarEditorialReviewRepository } from './infrastructure/prisma-radar-editorial-review.repository.js';
import { PrismaRadarSourceRepository } from './infrastructure/prisma-radar-source.repository.js';
import { PrismaRadarTriageRepository } from './infrastructure/prisma-radar-triage.repository.js';
import { AdminRadarCollectionController } from './presentation/admin-radar-collection.controller.js';
import { AdminRadarReviewController } from './presentation/admin-radar-review.controller.js';
import { AdminRadarSourcesController } from './presentation/admin-radar-sources.controller.js';
import { AdminRadarTriageController } from './presentation/admin-radar-triage.controller.js';
import {
  InternalRadarController,
  RADAR_WORKER_SECRET_TOKEN,
} from './presentation/internal-radar.controller.js';

export interface RadarModuleOptions {
  radarSourceRepository?: RadarSourceRepository;
  radarCollectionRepository?: RadarCollectionRepository;
  radarQueueProducer?: RadarQueueProducer;
  radarTriageRepository?: RadarTriageRepository;
  radarTriageAiClient?: RadarTriageAiClient;
  radarEditorialReviewRepository?: RadarEditorialReviewRepository;
  radarEditorialContentPort?: RadarEditorialContentPort;
  aiEnv?: Pick<ApiEnv, 'AI_SERVICE_URL' | 'AI_INTERNAL_SECRET' | 'AI_PROVIDER_ENABLED'>;
  workerSecret?: string;
}

@Module({})
export class RadarModule {
  static register(options: RadarModuleOptions = {}): DynamicModule {
    const repoProvider = options.radarSourceRepository
      ? {
          provide: RADAR_SOURCE_REPOSITORY_TOKEN,
          useValue: options.radarSourceRepository,
        }
      : {
          provide: RADAR_SOURCE_REPOSITORY_TOKEN,
          useClass: PrismaRadarSourceRepository,
        };

    const collectionRepoProvider = options.radarCollectionRepository
      ? {
          provide: RADAR_COLLECTION_REPOSITORY_TOKEN,
          useValue: options.radarCollectionRepository,
        }
      : {
          provide: RADAR_COLLECTION_REPOSITORY_TOKEN,
          useClass: PrismaRadarCollectionRepository,
        };

    const queueProducerProvider = options.radarQueueProducer
      ? {
          provide: RADAR_QUEUE_PRODUCER_TOKEN,
          useValue: options.radarQueueProducer,
        }
      : {
          provide: RADAR_QUEUE_PRODUCER_TOKEN,
          useClass: BullmqRadarQueueProducer,
        };

    const triageRepoProvider = options.radarTriageRepository
      ? {
          provide: RADAR_TRIAGE_REPOSITORY_TOKEN,
          useValue: options.radarTriageRepository,
        }
      : {
          provide: RADAR_TRIAGE_REPOSITORY_TOKEN,
          useClass: PrismaRadarTriageRepository,
        };

    const triageAiClientProvider = options.radarTriageAiClient
      ? {
          provide: RADAR_TRIAGE_AI_CLIENT_TOKEN,
          useValue: options.radarTriageAiClient,
        }
      : {
          provide: RADAR_TRIAGE_AI_CLIENT_TOKEN,
          useClass: HttpRadarTriageAiClient,
        };

    const reviewRepoProvider = options.radarEditorialReviewRepository
      ? {
          provide: RADAR_EDITORIAL_REVIEW_REPOSITORY_TOKEN,
          useValue: options.radarEditorialReviewRepository,
        }
      : {
          provide: RADAR_EDITORIAL_REVIEW_REPOSITORY_TOKEN,
          useClass: PrismaRadarEditorialReviewRepository,
        };

    const editorialContentPortProvider = options.radarEditorialContentPort
      ? {
          provide: RADAR_EDITORIAL_CONTENT_PORT_TOKEN,
          useValue: options.radarEditorialContentPort,
        }
      : {
          provide: RADAR_EDITORIAL_CONTENT_PORT_TOKEN,
          useClass: EditorialWorkflowContentAdapter,
        };

    return {
      module: RadarModule,
      controllers: [
        AdminRadarSourcesController,
        AdminRadarCollectionController,
        AdminRadarTriageController,
        AdminRadarReviewController,
        InternalRadarController,
      ],
      providers: [
        repoProvider,
        collectionRepoProvider,
        queueProducerProvider,
        triageRepoProvider,
        triageAiClientProvider,
        reviewRepoProvider,
        editorialContentPortProvider,
        {
          provide: RADAR_AI_ENV_TOKEN,
          useValue: options.aiEnv ?? {
            AI_SERVICE_URL: 'http://127.0.0.1:8000',
            AI_INTERNAL_SECRET: '',
            AI_PROVIDER_ENABLED: false,
          },
        },
        {
          provide: RADAR_WORKER_SECRET_TOKEN,
          useValue: options.workerSecret ?? '',
        },
        {
          provide: RadarSourceUseCases,
          useFactory: (repo: RadarSourceRepository) => new RadarSourceUseCases(repo),
          inject: [RADAR_SOURCE_REPOSITORY_TOKEN],
        },
        {
          provide: RadarCollectionUseCases,
          useFactory: (repo: RadarCollectionRepository, queueProducer: RadarQueueProducer) =>
            new RadarCollectionUseCases(repo, queueProducer),
          inject: [RADAR_COLLECTION_REPOSITORY_TOKEN, RADAR_QUEUE_PRODUCER_TOKEN],
        },
        {
          provide: RadarTriageUseCases,
          useFactory: (repo: RadarTriageRepository, aiClient: RadarTriageAiClient) =>
            new RadarTriageUseCases(repo, aiClient),
          inject: [RADAR_TRIAGE_REPOSITORY_TOKEN, RADAR_TRIAGE_AI_CLIENT_TOKEN],
        },
        {
          provide: RadarEditorialReviewUseCases,
          useFactory: (
            repo: RadarEditorialReviewRepository,
            contentPort: RadarEditorialContentPort,
          ) => new RadarEditorialReviewUseCases(repo, contentPort),
          inject: [RADAR_EDITORIAL_REVIEW_REPOSITORY_TOKEN, RADAR_EDITORIAL_CONTENT_PORT_TOKEN],
        },
      ],
      exports: [
        RadarSourceUseCases,
        RADAR_SOURCE_REPOSITORY_TOKEN,
        RadarCollectionUseCases,
        RADAR_COLLECTION_REPOSITORY_TOKEN,
        RadarTriageUseCases,
        RADAR_TRIAGE_REPOSITORY_TOKEN,
        RadarEditorialReviewUseCases,
        RADAR_EDITORIAL_REVIEW_REPOSITORY_TOKEN,
      ],
    };
  }
}
