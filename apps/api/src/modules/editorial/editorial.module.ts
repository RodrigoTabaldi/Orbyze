import { type DynamicModule, Module } from '@nestjs/common';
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
import { GetConceptBySlug } from './application/get-concept-by-slug.use-case.js';
import { GetConceptGraph } from './application/get-concept-graph.use-case.js';
import { GetPublishedArticleBySlug } from './application/get-published-article-by-slug.use-case.js';
import { ListPublishedArticles } from './application/list-published-articles.use-case.js';
import { PrismaArticleDraftWriter } from './infrastructure/prisma-article-draft.writer.js';
import { PrismaArticleReader } from './infrastructure/prisma-article.reader.js';
import { PrismaConceptGraphRepository } from './infrastructure/prisma-concept-graph.repository.js';
import { AdminArticlesController } from './presentation/admin-articles.controller.js';
import { AdminConceptsController } from './presentation/admin-concepts.controller.js';
import { ArticlesController } from './presentation/articles.controller.js';
import { ConceptsController } from './presentation/concepts.controller.js';

export interface EditorialModuleOptions {
  articleReader?: ArticleReader;
  articleDraftWriter?: ArticleDraftWriter;
  conceptGraphReader?: ConceptGraphReader;
  conceptGraphWriter?: ConceptGraphWriter;
}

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

    return {
      module: EditorialModule,
      controllers: [
        ArticlesController,
        AdminArticlesController,
        ConceptsController,
        AdminConceptsController,
      ],
      providers: [
        readerProvider,
        draftWriterProvider,
        conceptReaderProvider,
        conceptWriterProvider,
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
      ],
      exports: [
        ListPublishedArticles,
        GetPublishedArticleBySlug,
        CreateArticleDraft,
        GetConceptGraph,
        GetConceptBySlug,
        AddConceptEdge,
        ARTICLE_READER_TOKEN,
        CONCEPT_GRAPH_READER_TOKEN,
      ],
    };
  }
}
