import type { GuideReader } from '../application/guide-reader.port.js';

export const GUIDE_READER_TOKEN = Symbol('GUIDE_READER_TOKEN');

export class InMemoryGuideReader implements GuideReader {
  async findPublishedBySlug(): Promise<null> {
    return null;
  }
}
