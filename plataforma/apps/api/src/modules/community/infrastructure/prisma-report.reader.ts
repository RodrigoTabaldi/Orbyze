import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { ModerationReportItem, ReportReader } from '../application/report-reader.port.js';

@Injectable()
export class PrismaReportReader implements ReportReader {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async listReports(limit: number): Promise<readonly ModerationReportItem[]> {
    const rows = await this.prisma.report.findMany({
      take: limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        commentId: true,
        reason: true,
        status: true,
        createdAt: true,
        resolvedAt: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      commentId: row.commentId,
      reason: row.reason.toLowerCase(),
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
    }));
  }
}
