import { Module } from '@nestjs/common';
import {
  InMemoryToolCatalogReader,
  TOOL_CATALOG_READER_TOKEN,
} from './infrastructure/in-memory-tool-catalog.reader.js';

@Module({
  providers: [
    {
      provide: TOOL_CATALOG_READER_TOKEN,
      useClass: InMemoryToolCatalogReader,
    },
  ],
  exports: [TOOL_CATALOG_READER_TOKEN],
})
export class CatalogModule {}
