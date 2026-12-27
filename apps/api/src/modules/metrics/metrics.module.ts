import { Module } from '@nestjs/common';
import {
  InMemoryMetricsReader,
  METRICS_READER_TOKEN,
} from './infrastructure/in-memory-metrics.reader.js';

@Module({
  providers: [
    {
      provide: METRICS_READER_TOKEN,
      useClass: InMemoryMetricsReader,
    },
  ],
  exports: [METRICS_READER_TOKEN],
})
export class MetricsModule {}
