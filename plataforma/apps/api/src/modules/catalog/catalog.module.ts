import { type DynamicModule, Module } from '@nestjs/common';
import {
  ComparePublishedTools,
  EstimateToolApiCost,
  GetPublishedToolBySlug,
  ListPublishedTools,
} from './application/catalog.use-cases.js';
import {
  TOOL_CATALOG_READER_TOKEN,
  type ToolCatalogReader,
} from './application/tool-catalog-reader.port.js';
import { PrismaToolCatalogReader } from './infrastructure/prisma-tool-catalog.reader.js';
import { ToolsController } from './presentation/tools.controller.js';

export interface CatalogModuleOptions {
  toolCatalogReader?: ToolCatalogReader;
}

@Module({})
export class CatalogModule {
  static register(options: CatalogModuleOptions = {}): DynamicModule {
    const readerProvider = options.toolCatalogReader
      ? {
          provide: TOOL_CATALOG_READER_TOKEN,
          useValue: options.toolCatalogReader,
        }
      : {
          provide: TOOL_CATALOG_READER_TOKEN,
          useClass: PrismaToolCatalogReader,
        };

    return {
      module: CatalogModule,
      controllers: [ToolsController],
      providers: [
        readerProvider,
        {
          provide: ListPublishedTools,
          inject: [TOOL_CATALOG_READER_TOKEN],
          useFactory: (reader: ToolCatalogReader) => new ListPublishedTools(reader),
        },
        {
          provide: GetPublishedToolBySlug,
          inject: [TOOL_CATALOG_READER_TOKEN],
          useFactory: (reader: ToolCatalogReader) => new GetPublishedToolBySlug(reader),
        },
        {
          provide: ComparePublishedTools,
          inject: [TOOL_CATALOG_READER_TOKEN],
          useFactory: (reader: ToolCatalogReader) => new ComparePublishedTools(reader),
        },
        EstimateToolApiCost,
      ],
      exports: [
        TOOL_CATALOG_READER_TOKEN,
        ListPublishedTools,
        GetPublishedToolBySlug,
        ComparePublishedTools,
        EstimateToolApiCost,
      ],
    };
  }
}
