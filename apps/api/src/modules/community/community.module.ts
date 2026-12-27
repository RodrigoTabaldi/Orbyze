import { type DynamicModule, Module } from '@nestjs/common';
import { ListModerationReports } from './application/list-moderation-reports.use-case.js';
import { REPORT_READER_TOKEN, type ReportReader } from './application/report-reader.port.js';
import {
  COMMUNITY_SUMMARY_READER_TOKEN,
  InMemoryCommunitySummaryReader,
} from './infrastructure/in-memory-community.reader.js';
import { PrismaReportReader } from './infrastructure/prisma-report.reader.js';
import { AdminReportsController } from './presentation/admin-reports.controller.js';

export interface CommunityModuleOptions {
  reportReader?: ReportReader;
}

@Module({})
export class CommunityModule {
  static register(options: CommunityModuleOptions = {}): DynamicModule {
    const reportReaderProvider = options.reportReader
      ? {
          provide: REPORT_READER_TOKEN,
          useValue: options.reportReader,
        }
      : {
          provide: REPORT_READER_TOKEN,
          useClass: PrismaReportReader,
        };

    return {
      module: CommunityModule,
      controllers: [AdminReportsController],
      providers: [
        {
          provide: COMMUNITY_SUMMARY_READER_TOKEN,
          useClass: InMemoryCommunitySummaryReader,
        },
        reportReaderProvider,
        {
          provide: ListModerationReports,
          inject: [REPORT_READER_TOKEN],
          useFactory: (reader: ReportReader) => new ListModerationReports(reader),
        },
      ],
      exports: [COMMUNITY_SUMMARY_READER_TOKEN, ListModerationReports],
    };
  }
}
