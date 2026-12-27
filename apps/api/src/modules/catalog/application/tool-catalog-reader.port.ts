import type { ToolSummaryEntity } from '../domain/tool.entity.js';

export interface ToolCatalogReader {
  findPublishedBySlug(slug: string): Promise<ToolSummaryEntity | null>;
}
