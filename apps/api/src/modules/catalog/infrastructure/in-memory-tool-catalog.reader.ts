import type { ToolCatalogReader } from '../application/tool-catalog-reader.port.js';

export const TOOL_CATALOG_READER_TOKEN = Symbol('TOOL_CATALOG_READER_TOKEN');

export class InMemoryToolCatalogReader implements ToolCatalogReader {
  async findPublishedBySlug(): Promise<null> {
    return null;
  }
}
