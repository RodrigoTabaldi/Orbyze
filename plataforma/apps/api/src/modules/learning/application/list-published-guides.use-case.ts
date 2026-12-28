import type { GuideSummary } from '../domain/guide.entity.js';
import type { GuideReader } from './guide-reader.port.js';

export class ListPublishedGuides {
  constructor(private readonly reader: GuideReader) {}

  async execute(): Promise<GuideSummary[]> {
    return this.reader.listPublished();
  }
}
