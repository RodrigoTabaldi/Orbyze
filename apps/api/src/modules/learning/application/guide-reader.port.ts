import type { GuideReference } from '../domain/guide.entity.js';

export interface GuideReader {
  findPublishedBySlug(slug: string): Promise<GuideReference | null>;
}
