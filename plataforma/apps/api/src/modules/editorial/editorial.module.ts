import { type DynamicModule, Global, Module } from '@nestjs/common';
import {
  ARTICLE_DRAFT_WRITER_TOKEN,
  type ArticleDraftWriter,
} from './application/article-draft-writer.port.js';
import { ARTICLE_READER_TOKEN, type ArticleReader } from './application/article-reader.port.js';
import { AddConceptEdge } from './application/add-concept-edge.use-case.js';
import {
  CONCEPT_GRAPH_READER_TOKEN,
  CONCEPT_GRAPH_WRITER_TOKEN,
  type ConceptGraphReader,
  type ConceptGraphWriter,
} from './application/concept-graph.port.js';
import { CreateArticleDraft } from './application/create-article-draft.use-case.js';
import {
  EDITORIAL_ADMIN_REPOSITORY_TOKEN,
  EDITORIAL_EVENT_PROCESSOR_TOKEN,
  WEB_REVALIDATION_PORT_TOKEN,
  type EditorialAdminRepository,
  type EditorialEventProcessor,
  type WebRevalidationPort,
} from './application/editorial-admin.port.js';
import { EditorialWorkflowUseCases } from './application/editorial-workflow.use-cases.js';
import { GetConceptBySlug } from './application/get-concept-by-slug.use-case.js';
import { GetConceptGraph } from './application/get-concept-graph.use-case.js';
import { GetPublishedArticleBySlug } from './application/get-published-article-by-slug.use-case.js';
import { ListPublishedArticles } from './application/list-published-articles.use-case.js';
import {
  NEWS_SELECTION_REPOSITORY_TOKEN,
  type NewsSelectionRepository,
} from './application/news-selection.port.js';
import { NewsSelectionUseCases } from './application/news-selection.use-cases.js';
import { SearchPublishedContent } from './application/search-published-content.use-case.js';
import {
  UNIFIED_SEARCH_READER_TOKEN,
  type UnifiedSearchReader,
} from './application/unified-search.port.js';
import { EditorialEventConsumerService } from './infrastructure/editorial-event-consumer.service.js';
import { PrismaArticleDraftWriter } from './infrastructure/prisma-article-draft.writer.js';
import { PrismaArticleReader } from './infrastructure/prisma-article.reader.js';
import { PrismaConceptGraphRepository } from './infrastructure/prisma-concept-graph.repository.js';
import { PrismaEditorialRepository } from './infrastructure/prisma-editorial.repository.js';
import { PrismaNewsSelectionRepository } from './infrastructure/prisma-news-selection.repository.js';
import { PrismaSearchProjectionReader } from './infrastructure/prisma-search-projection.reader.js';
import { PrismaUnifiedSearchReader } from './infrastructure/prisma-unified-search.reader.js';
import {
  HttpWebRevalidationAdapter,
  NoopWebRevalidationAdapter,
} from './infrastructure/web-revalidation.adapter.js';
import { AdminArticlesController } from './presentation/admin-articles.controller.js';
import { AdminConceptsController } from './presentation/admin-concepts.controller.js';
import { AdminContentsController } from './presentation/admin-contents.controller.js';
import { AdminNewsSelectionController } from './presentation/admin-news-selection.controller.js';
import { ArticlesController } from './presentation/articles.controller.js';
import { ConceptsController } from './presentation/concepts.controller.js';
import { NewsSelectionController } from './presentation/news-selection.controller.js';
import { SearchController } from './presentation/search.controller.js';
import {
  InternalEditorialController,
  WORKER_SECRET_TOKEN,
} from './presentation/internal-editorial.controller.js';

export interface EditorialModuleOptions {
  articleReader?: ArticleReader;
  articleDraftWriter?: ArticleDraftWriter;
  conceptGraphReader?: ConceptGraphReader;
  conceptGraphWriter?: ConceptGraphWriter;
  editorialAdminRepository?: EditorialAdminRepository;
  editorialEventProcessor?: EditorialEventProcessor;
  newsSelectionRepository?: NewsSelectionRepository;
  radarSelectionRefreshMinutes?: number;
  unifiedSearchReader?: UnifiedSearchReader;
  webRevalidationPort?: WebRevalidationPort;
  webBaseUrl?: string;
  authSecret?: string;
  enableWebRevalidation?: boolean;
  workerSecret?: string;
}

@Global()
@Module({})
export class EditorialModule {
  static register(options: EditorialModuleOptions = {}): DynamicModule {
    const readerProvider = options.articleReader
      ? {
          provide: ARTICLE_READER_TOKEN,
          useValue: options.articleReader,
        }
      : {
          provide: ARTICLE_READER_TOKEN,
          useClass: PrismaArticleReader,
        };

    const draftWriterProvider = options.articleDraftWriter
      ? {
          provide: ARTICLE_DRAFT_WRITER_TOKEN,
          useValue: options.articleDraftWriter,
        }
      : {
          provide: ARTICLE_DRAFT_WRITER_TOKEN,
          useClass: PrismaArticleDraftWriter,
        };

    const conceptReaderProvider = options.conceptGraphReader
      ? {
          provide: CONCEPT_GRAPH_READER_TOKEN,
          useValue: options.conceptGraphReader,
        }
      : {
          provide: CONCEPT_GRAPH_READER_TOKEN,
          useClass: PrismaConceptGraphRepository,
        };

    const conceptWriterProvider = options.conceptGraphWriter
      ? {
          provide: CONCEPT_GRAPH_WRITER_TOKEN,
          useValue: options.conceptGraphWriter,
        }
      : {
          provide: CONCEPT_GRAPH_WRITER_TOKEN,
          useClass: PrismaConceptGraphRepository,
        };

    const editorialRepoProvider = options.editorialAdminRepository
      ? {
          provide: EDITORIAL_ADMIN_REPOSITORY_TOKEN,
          useValue: options.editorialAdminRepository,
        }
      : {
          provide: EDITORIAL_ADMIN_REPOSITORY_TOKEN,
          useClass: PrismaEditorialRepository,
        };

    const revalidationProvider = options.webRevalidationPort
      ? {
          provide: WEB_REVALIDATION_PORT_TOKEN,
          useValue: options.webRevalidationPort,
        }
      : options.webBaseUrl && options.authSecret
        ? {
            provide: WEB_REVALIDATION_PORT_TOKEN,
            useValue: new HttpWebRevalidationAdapter({
              webBaseUrl: options.webBaseUrl,
              authSecret: options.authSecret,
              enabled: options.enableWebRevalidation ?? false,
            }),
          }
        : {
            provide: WEB_REVALIDATION_PORT_TOKEN,
            useClass: NoopWebRevalidationAdapter,
          };

    const eventProcessorProvider = options.editorialEventProcessor
      ? {
          provide: EDITORIAL_EVENT_PROCESSOR_TOKEN,
          useValue: options.editorialEventProcessor,
        }
      : {
          provide: EDITORIAL_EVENT_PROCESSOR_TOKEN,
          useClass: EditorialEventConsumerService,
        };

    const unifiedSearchProvider = options.unifiedSearchReader
      ? {
          provide: UNIFIED_SEARCH_READER_TOKEN,
          useValue: options.unifiedSearchReader,
        }
      : {
          provide: UNIFIED_SEARCH_READER_TOKEN,
          useClass: PrismaUnifiedSearchReader,
        };

    const newsSelectionRepoProvider = options.newsSelectionRepository
      ? {
          provide: NEWS_SELECTION_REPOSITORY_TOKEN,
          useValue: options.newsSelectionRepository,
        }
      : {
          provide: NEWS_SELECTION_REPOSITORY_TOKEN,
          useClass: PrismaNewsSelectionRepository,
        };

    return {
      module: EditorialModule,
      controllers: [
        ArticlesController,
        AdminArticlesController,
        AdminContentsController,
        ConceptsController,
        AdminConceptsController,
        SearchController,
        NewsSelectionController,
        AdminNewsSelectionController,
        InternalEditorialController,
      ],
      providers: [
        { provide: WORKER_SECRET_TOKEN, useValue: options.workerSecret ?? '' },
        readerProvider,
        draftWriterProvider,
        conceptReaderProvider,
        conceptWriterProvider,
        editorialRepoProvider,
        revalidationProvider,
        eventProcessorProvider,
        unifiedSearchProvider,
        newsSelectionRepoProvider,
        PrismaSearchProjectionReader,
        {
          provide: NewsSelectionUseCases,
          inject: [NEWS_SELECTION_REPOSITORY_TOKEN, WEB_REVALIDATION_PORT_TOKEN],
          useFactory: (repo: NewsSelectionRepository, revalidation: WebRevalidationPort) =>
            new NewsSelectionUseCases(repo, revalidation, {
              refreshIntervalMinutes: options.radarSelectionRefreshMinutes,
            }),
        },
        {
          provide: SearchPublishedContent,
          inject: [UNIFIED_SEARCH_READER_TOKEN],
          useFactory: (reader: UnifiedSearchReader) => new SearchPublishedContent(reader),
        },
        {
          provide: ListPublishedArticles,
          inject: [ARTICLE_READER_TOKEN],
          useFactory: (reader: ArticleReader) => new ListPublishedArticles(reader),
        },
        {
          provide: GetPublishedArticleBySlug,
          inject: [ARTICLE_READER_TOKEN],
          useFactory: (reader: ArticleReader) => new GetPublishedArticleBySlug(reader),
        },
        {
          provide: CreateArticleDraft,
          inject: [ARTICLE_DRAFT_WRITER_TOKEN],
          useFactory: (writer: ArticleDraftWriter) => new CreateArticleDraft(writer),
        },
        {
          provide: GetConceptGraph,
          inject: [CONCEPT_GRAPH_READER_TOKEN],
          useFactory: (reader: ConceptGraphReader) => new GetConceptGraph(reader),
        },
        {
          provide: GetConceptBySlug,
          inject: [CONCEPT_GRAPH_READER_TOKEN],
          useFactory: (reader: ConceptGraphReader) => new GetConceptBySlug(reader),
        },
        {
          provide: AddConceptEdge,
          inject: [CONCEPT_GRAPH_WRITER_TOKEN],
          useFactory: (writer: ConceptGraphWriter) => new AddConceptEdge(writer),
        },
        {
          provide: EditorialWorkflowUseCases,
          inject: [
            EDITORIAL_ADMIN_REPOSITORY_TOKEN,
            EDITORIAL_EVENT_PROCESSOR_TOKEN,
            NewsSelectionUseCases,
          ],
          useFactory: (
            repo: EditorialAdminRepository,
            processor: EditorialEventProcessor,
            newsSelection: NewsSelectionUseCases,
          ) =>
            new EditorialWorkflowUseCases(repo, processor, async (contentId, actorId, reason) => {
              await newsSelection.withdrawContentFromSelection({
                contentId,
                actorUserId: actorId,
                reason,
              });
            }),
        },
      ],
      exports: [
        ListPublishedArticles,
        GetPublishedArticleBySlug,
        CreateArticleDraft,
        GetConceptGraph,
        GetConceptBySlug,
        AddConceptEdge,
        EditorialWorkflowUseCases,
        NewsSelectionUseCases,
        PrismaSearchProjectionReader,
        ARTICLE_READER_TOKEN,
        CONCEPT_GRAPH_READER_TOKEN,
        EDITORIAL_ADMIN_REPOSITORY_TOKEN,
        EDITORIAL_EVENT_PROCESSOR_TOKEN,
        NEWS_SELECTION_REPOSITORY_TOKEN,
      ],
    };
  }
}
