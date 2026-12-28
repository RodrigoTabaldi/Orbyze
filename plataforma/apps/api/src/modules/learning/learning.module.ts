import { type DynamicModule, Module } from '@nestjs/common';
import type { ApiEnv } from '../../config/env.js';
import {
  EXERCISE_REPOSITORY_TOKEN,
  type ExerciseRepository,
} from './application/exercise-repository.port.js';
import {
  GetPublishedExercise,
  ListPublishedExercises,
  StartExercise,
} from './application/exercise-queries.use-case.js';
import { GetMyLearningProgress } from './application/get-my-learning-progress.use-case.js';
import { GetPublishedGuideBySlug } from './application/get-published-guide-by-slug.use-case.js';
import type { GuideReader, LearningProgressReader } from './application/guide-reader.port.js';
import { ListPublishedGuides } from './application/list-published-guides.use-case.js';
import { SubmitExerciseAttempt } from './application/submit-exercise-attempt.use-case.js';
import {
  MEU_ESPACO_REPOSITORY_TOKEN,
  type MeuEspacoRepository,
} from './application/meu-espaco.port.js';
import { IndexLessonChunks } from './application/index-lesson-chunks.use-case.js';
import { RequestTutorHint } from './application/request-tutor-hint.use-case.js';
import {
  TUTOR_AI_CLIENT_TOKEN,
  TUTOR_REPOSITORY_TOKEN,
  InMemoryTutorRepository,
  NoopTutorAiClient,
} from './infrastructure/in-memory-tutor.repository.js';
import { HttpTutorAiClient } from './infrastructure/http-tutor-ai.client.js';
import { PrismaTutorRepository } from './infrastructure/prisma-tutor.repository.js';
import { TutorBudgetGuard, TutorTelemetryTracker } from './domain/tutor.entity.js';
import type { TutorAiClient, TutorRepository } from './application/tutor.port.js';
import {
  CleanupExpiredVisitors,
  ExecuteVisitorImport,
  GetImportPreview,
  GetMeuEspacoDashboard,
  SetGuideFavorite,
} from './application/meu-espaco.use-cases.js';
import {
  GUIDE_READER_TOKEN,
  LEARNING_PROGRESS_READER_TOKEN,
} from './infrastructure/in-memory-guide.reader.js';
import { InMemoryMeuEspacoRepository } from './infrastructure/in-memory-meu-espaco.repository.js';
import { MetricsExclusionWriter } from './infrastructure/metrics-exclusion.writer.js';
import { PrismaExerciseRepository } from './infrastructure/prisma-exercise.repository.js';
import { PrismaGuideReader } from './infrastructure/prisma-guide.reader.js';
import { PrismaLearningProgressReader } from './infrastructure/prisma-learning-progress.reader.js';
import { PrismaMeuEspacoRepository } from './infrastructure/prisma-meu-espaco.repository.js';
import {
  LEARNING_ENV_TOKEN,
  LearningActorService,
} from './infrastructure/visitor-cookie.service.js';
import { ExercisesController } from './presentation/exercises.controller.js';
import { GuidesController } from './presentation/guides.controller.js';
import { MeProgressController } from './presentation/me-progress.controller.js';
import { MeuEspacoController } from './presentation/meu-espaco.controller.js';
import { TutorController } from './presentation/tutor.controller.js';

export interface LearningModuleOptions {
  env: ApiEnv;
  exerciseRepository?: ExerciseRepository;
  guideReader?: GuideReader;
  learningProgressReader?: LearningProgressReader;
  meuEspacoRepository?: MeuEspacoRepository;
  tutorRepository?: TutorRepository;
  tutorAiClient?: TutorAiClient;
}

@Module({})
export class LearningModule {
  static register(options: LearningModuleOptions): DynamicModule {
    const exerciseRepoProvider = options.exerciseRepository
      ? {
          provide: EXERCISE_REPOSITORY_TOKEN,
          useValue: options.exerciseRepository,
        }
      : {
          provide: EXERCISE_REPOSITORY_TOKEN,
          useClass: PrismaExerciseRepository,
        };

    const guideReaderProvider = options.guideReader
      ? {
          provide: GUIDE_READER_TOKEN,
          useValue: options.guideReader,
        }
      : {
          provide: GUIDE_READER_TOKEN,
          useClass: PrismaGuideReader,
        };

    const progressReaderProvider = options.learningProgressReader
      ? {
          provide: LEARNING_PROGRESS_READER_TOKEN,
          useValue: options.learningProgressReader,
        }
      : {
          provide: LEARNING_PROGRESS_READER_TOKEN,
          useClass: PrismaLearningProgressReader,
        };

    return {
      module: LearningModule,
      controllers: [
        GuidesController,
        MeProgressController,
        ExercisesController,
        MeuEspacoController,
        TutorController,
      ],
      providers: [
        {
          provide: LEARNING_ENV_TOKEN,
          useValue: options.env,
        },
        MetricsExclusionWriter,
        exerciseRepoProvider,
        guideReaderProvider,
        progressReaderProvider,
        options.meuEspacoRepository
          ? {
              provide: MEU_ESPACO_REPOSITORY_TOKEN,
              useValue: options.meuEspacoRepository,
            }
          : {
              provide: MEU_ESPACO_REPOSITORY_TOKEN,
              useClass:
                options.exerciseRepository || options.guideReader
                  ? InMemoryMeuEspacoRepository
                  : PrismaMeuEspacoRepository,
            },
        LearningActorService,
        {
          provide: GetImportPreview,
          inject: [MEU_ESPACO_REPOSITORY_TOKEN],
          useFactory: (repository: MeuEspacoRepository) => new GetImportPreview(repository),
        },
        {
          provide: ExecuteVisitorImport,
          inject: [MEU_ESPACO_REPOSITORY_TOKEN],
          useFactory: (repository: MeuEspacoRepository) => new ExecuteVisitorImport(repository),
        },
        {
          provide: SetGuideFavorite,
          inject: [MEU_ESPACO_REPOSITORY_TOKEN],
          useFactory: (repository: MeuEspacoRepository) => new SetGuideFavorite(repository),
        },
        {
          provide: GetMeuEspacoDashboard,
          inject: [MEU_ESPACO_REPOSITORY_TOKEN],
          useFactory: (repository: MeuEspacoRepository) => new GetMeuEspacoDashboard(repository),
        },
        {
          provide: CleanupExpiredVisitors,
          inject: [MEU_ESPACO_REPOSITORY_TOKEN],
          useFactory: (repository: MeuEspacoRepository) => new CleanupExpiredVisitors(repository),
        },
        {
          provide: ListPublishedGuides,
          inject: [GUIDE_READER_TOKEN],
          useFactory: (reader: GuideReader) => new ListPublishedGuides(reader),
        },
        {
          provide: GetPublishedGuideBySlug,
          inject: [GUIDE_READER_TOKEN],
          useFactory: (reader: GuideReader) => new GetPublishedGuideBySlug(reader),
        },
        {
          provide: GetMyLearningProgress,
          inject: [GUIDE_READER_TOKEN, LEARNING_PROGRESS_READER_TOKEN],
          useFactory: (guideReader: GuideReader, progressReader: LearningProgressReader) =>
            new GetMyLearningProgress(guideReader, progressReader),
        },
        {
          provide: ListPublishedExercises,
          inject: [EXERCISE_REPOSITORY_TOKEN],
          useFactory: (repository: ExerciseRepository) => new ListPublishedExercises(repository),
        },
        {
          provide: GetPublishedExercise,
          inject: [EXERCISE_REPOSITORY_TOKEN],
          useFactory: (repository: ExerciseRepository) => new GetPublishedExercise(repository),
        },
        {
          provide: StartExercise,
          inject: [EXERCISE_REPOSITORY_TOKEN],
          useFactory: (repository: ExerciseRepository) => new StartExercise(repository),
        },
        {
          provide: SubmitExerciseAttempt,
          inject: [EXERCISE_REPOSITORY_TOKEN],
          useFactory: (repository: ExerciseRepository) => new SubmitExerciseAttempt(repository),
        },
        options.tutorRepository
          ? {
              provide: TUTOR_REPOSITORY_TOKEN,
              useValue: options.tutorRepository,
            }
          : {
              provide: TUTOR_REPOSITORY_TOKEN,
              useClass:
                options.exerciseRepository || options.guideReader
                  ? InMemoryTutorRepository
                  : PrismaTutorRepository,
            },
        options.tutorAiClient
          ? {
              provide: TUTOR_AI_CLIENT_TOKEN,
              useValue: options.tutorAiClient,
            }
          : {
              provide: TUTOR_AI_CLIENT_TOKEN,
              useClass:
                options.exerciseRepository || options.guideReader
                  ? NoopTutorAiClient
                  : HttpTutorAiClient,
            },
        {
          provide: TutorBudgetGuard,
          useFactory: () => new TutorBudgetGuard(options.env.TUTOR_DAILY_BUDGET_CENTS),
        },
        {
          provide: TutorTelemetryTracker,
          useFactory: () => new TutorTelemetryTracker(),
        },
        {
          provide: IndexLessonChunks,
          inject: [TUTOR_REPOSITORY_TOKEN, TUTOR_AI_CLIENT_TOKEN],
          useFactory: (repository: TutorRepository, aiClient: TutorAiClient) =>
            new IndexLessonChunks(repository, aiClient, {
              embeddingModel: options.env.TUTOR_EMBEDDING_MODEL,
              providerEnabled: options.env.AI_PROVIDER_ENABLED,
            }),
        },
        {
          provide: RequestTutorHint,
          inject: [
            TUTOR_REPOSITORY_TOKEN,
            TUTOR_AI_CLIENT_TOKEN,
            TutorBudgetGuard,
            TutorTelemetryTracker,
          ],
          useFactory: (
            repository: TutorRepository,
            aiClient: TutorAiClient,
            budgetGuard: TutorBudgetGuard,
            telemetry: TutorTelemetryTracker,
          ) =>
            new RequestTutorHint(repository, aiClient, budgetGuard, telemetry, {
              providerEnabled: options.env.AI_PROVIDER_ENABLED,
              dailyBudgetCents: options.env.TUTOR_DAILY_BUDGET_CENTS,
              callCostCents: options.env.TUTOR_CALL_COST_CENTS,
              timeoutMs: options.env.TUTOR_TIMEOUT_MS,
            }),
        },
      ],
      exports: [
        GUIDE_READER_TOKEN,
        LEARNING_PROGRESS_READER_TOKEN,
        EXERCISE_REPOSITORY_TOKEN,
        MEU_ESPACO_REPOSITORY_TOKEN,
        LearningActorService,
        ListPublishedGuides,
        GetPublishedGuideBySlug,
        GetMyLearningProgress,
        ListPublishedExercises,
        GetPublishedExercise,
        StartExercise,
        SubmitExerciseAttempt,
        GetImportPreview,
        ExecuteVisitorImport,
        SetGuideFavorite,
        GetMeuEspacoDashboard,
        CleanupExpiredVisitors,
        IndexLessonChunks,
        RequestTutorHint,
      ],
    };
  }
}
