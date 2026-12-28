import type { CommunitySummaryReader } from '../application/community-summary-reader.port.js';

export const COMMUNITY_SUMMARY_READER_TOKEN = Symbol('COMMUNITY_SUMMARY_READER_TOKEN');

export class InMemoryCommunitySummaryReader implements CommunitySummaryReader {
  async countVisibleByArticle(): Promise<number> {
    return 0;
  }
}
