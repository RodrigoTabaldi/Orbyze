import type { ToolDetailEntity, ToolSummaryEntity } from '../domain/tool.entity.js';

export const TOOL_CATALOG_READER_TOKEN = Symbol('TOOL_CATALOG_READER_TOKEN');

export interface ToolCatalogReader {
  listAllPublished(): Promise<ToolDetailEntity[]>;
  findPublishedBySlug(slug: string): Promise<ToolDetailEntity | null>;
  findPublishedBySlugs(slugs: readonly string[]): Promise<ToolDetailEntity[]>;
}

export type { ToolSummaryEntity };
