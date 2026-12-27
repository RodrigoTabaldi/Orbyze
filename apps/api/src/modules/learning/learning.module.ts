import { Module } from '@nestjs/common';
import {
  GUIDE_READER_TOKEN,
  InMemoryGuideReader,
} from './infrastructure/in-memory-guide.reader.js';

@Module({
  providers: [
    {
      provide: GUIDE_READER_TOKEN,
      useClass: InMemoryGuideReader,
    },
  ],
  exports: [GUIDE_READER_TOKEN],
})
export class LearningModule {}
