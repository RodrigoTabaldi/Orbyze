export const REPORT_READER_TOKEN = Symbol('REPORT_READER_TOKEN');

export interface ModerationReportItem {
  readonly id: string;
  readonly commentId: string;
  readonly reason: string;
  readonly status: 'OPEN' | 'REVIEWED' | 'DISMISSED' | 'ACTIONED';
  readonly createdAt: string;
  readonly resolvedAt: string | null;
}

export interface ReportReader {
  listReports(limit: number): Promise<readonly ModerationReportItem[]>;
}
