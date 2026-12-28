import { type DynamicModule, Module } from '@nestjs/common';
import {
  InMemoryMetricsReader,
  METRICS_READER_TOKEN,
} from './infrastructure/in-memory-metrics.reader.js';
import {
  METRICS_TIME_ZONE,
  PrismaMetricsService,
} from './infrastructure/prisma-metrics.service.js';
import { MetricsController } from './presentation/metrics.controller.js';

@Module({})
export class MetricsModule {
  static register(timeZone: string): DynamicModule {
    return {
      module: MetricsModule,
      controllers: [MetricsController],
      providers: [
        { provide: METRICS_READER_TOKEN, useClass: InMemoryMetricsReader },
        { provide: METRICS_TIME_ZONE, useValue: timeZone },
        PrismaMetricsService,
      ],
      exports: [METRICS_READER_TOKEN],
    };
  }
}
