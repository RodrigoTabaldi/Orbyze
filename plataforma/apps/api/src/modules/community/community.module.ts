import { type DynamicModule, Module } from '@nestjs/common';
import type { ApiEnv } from '../../config/env.js';
import {
  COMMUNITY_REPOSITORY_TOKEN,
  type CommunityRepository,
} from './application/comment-repository.port.js';
import { CreateComment } from './application/create-comment.use-case.js';
import { EditComment } from './application/edit-comment.use-case.js';
import { ListArticleComments } from './application/list-article-comments.use-case.js';
import {
  GetCommentThread,
  ListCommentReplies,
} from './application/list-comment-replies.use-case.js';
import { ListHubDiscussions } from './application/list-hub-discussions.use-case.js';
import { ListModerationReports } from './application/list-moderation-reports.use-case.js';
import {
  ListModerationActions,
  ListModerationQueue,
  ModerateComment,
  ResolveModerationReport,
} from './application/moderation.use-cases.js';
import {
  COMMENT_RATE_LIMITER_TOKEN,
  type CommentRateLimiter,
} from './application/rate-limiter.port.js';
import { ReportComment } from './application/report-comment.use-case.js';
import { REPORT_READER_TOKEN, type ReportReader } from './application/report-reader.port.js';
import {
  InMemoryCommentRateLimiter,
  RedisCommentRateLimiter,
} from './infrastructure/comment-rate-limiter.service.js';
import {
  COMMUNITY_SUMMARY_READER_TOKEN,
  InMemoryCommunitySummaryReader,
} from './infrastructure/in-memory-community.reader.js';
import { PrismaCommentRepository } from './infrastructure/prisma-comment.repository.js';
import { PrismaReportReader } from './infrastructure/prisma-report.reader.js';
import {
  AdminReportsController,
  USE_LEGACY_REPORT_READER_TOKEN,
} from './presentation/admin-reports.controller.js';
import { CommentsController } from './presentation/comments.controller.js';
import { HubController } from './presentation/hub.controller.js';

export interface CommunityModuleOptions {
  env?: ApiEnv;
  reportReader?: ReportReader;
  communityRepository?: CommunityRepository;
  commentRateLimiter?: CommentRateLimiter;
}

@Module({})
export class CommunityModule {
  static register(options: CommunityModuleOptions = {}): DynamicModule {
    const reportReaderProvider = options.reportReader
      ? {
          provide: REPORT_READER_TOKEN,
          useValue: options.reportReader,
        }
      : {
          provide: REPORT_READER_TOKEN,
          useClass: PrismaReportReader,
        };

    const communityRepositoryProvider = options.communityRepository
      ? {
          provide: COMMUNITY_REPOSITORY_TOKEN,
          useValue: options.communityRepository,
        }
      : {
          provide: COMMUNITY_REPOSITORY_TOKEN,
          useClass: PrismaCommentRepository,
        };

    const rateLimiterProvider = options.commentRateLimiter
      ? {
          provide: COMMENT_RATE_LIMITER_TOKEN,
          useValue: options.commentRateLimiter,
        }
      : {
          provide: COMMENT_RATE_LIMITER_TOKEN,
          useFactory: () =>
            options.env?.REDIS_URL && options.env.NODE_ENV !== 'test'
              ? new RedisCommentRateLimiter({
                  redisUrl: options.env.REDIS_URL,
                  keyPrefix: options.env.REDIS_KEY_PREFIX,
                  maxPerWindow: options.env.COMMENT_RATE_LIMIT_PER_MIN,
                })
              : new InMemoryCommentRateLimiter(),
        };

    return {
      module: CommunityModule,
      controllers: [HubController, CommentsController, AdminReportsController],
      providers: [
        {
          provide: COMMUNITY_SUMMARY_READER_TOKEN,
          useClass: InMemoryCommunitySummaryReader,
        },
        {
          provide: USE_LEGACY_REPORT_READER_TOKEN,
          useValue: Boolean(options.reportReader),
        },
        reportReaderProvider,
        communityRepositoryProvider,
        rateLimiterProvider,
        {
          provide: ListModerationReports,
          inject: [REPORT_READER_TOKEN],
          useFactory: (reader: ReportReader) => new ListModerationReports(reader),
        },
        {
          provide: ListHubDiscussions,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new ListHubDiscussions(repo),
        },
        {
          provide: ListArticleComments,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new ListArticleComments(repo),
        },
        {
          provide: ListCommentReplies,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new ListCommentReplies(repo),
        },
        {
          provide: GetCommentThread,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new GetCommentThread(repo),
        },
        {
          provide: CreateComment,
          inject: [COMMUNITY_REPOSITORY_TOKEN, COMMENT_RATE_LIMITER_TOKEN],
          useFactory: (repo: CommunityRepository, limiter: CommentRateLimiter) =>
            new CreateComment(repo, limiter),
        },
        {
          provide: EditComment,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new EditComment(repo),
        },
        {
          provide: ReportComment,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new ReportComment(repo),
        },
        {
          provide: ListModerationQueue,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new ListModerationQueue(repo),
        },
        {
          provide: ResolveModerationReport,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new ResolveModerationReport(repo),
        },
        {
          provide: ModerateComment,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new ModerateComment(repo),
        },
        {
          provide: ListModerationActions,
          inject: [COMMUNITY_REPOSITORY_TOKEN],
          useFactory: (repo: CommunityRepository) => new ListModerationActions(repo),
        },
      ],
      exports: [
        COMMUNITY_SUMMARY_READER_TOKEN,
        COMMUNITY_REPOSITORY_TOKEN,
        ListModerationReports,
        ListHubDiscussions,
        ListArticleComments,
      ],
    };
  }
}
