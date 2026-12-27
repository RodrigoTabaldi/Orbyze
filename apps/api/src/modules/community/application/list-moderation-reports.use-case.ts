import type { ModerationReportItem, ReportReader } from './report-reader.port.js';

export const DEFAULT_REPORTS_LIMIT = 20;
export const MAX_REPORTS_LIMIT = 50;

export class ListModerationReports {
  constructor(private readonly reader: ReportReader) {}

  async execute(limit = DEFAULT_REPORTS_LIMIT): Promise<{
    items: readonly ModerationReportItem[];
  }> {
    const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), MAX_REPORTS_LIMIT);
    const items = await this.reader.listReports(safeLimit);
    return { items };
  }
}
