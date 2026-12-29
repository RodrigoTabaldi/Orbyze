import { timingSafeEqual } from 'node:crypto';
import { Controller, ForbiddenException, Headers, Inject, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import {
  EDITORIAL_EVENT_PROCESSOR_TOKEN,
  type EditorialEventProcessor,
} from '../application/editorial-admin.port.js';
import { NewsSelectionUseCases } from '../application/news-selection.use-cases.js';

export const WORKER_SECRET_TOKEN = Symbol('WORKER_SECRET_TOKEN');

@Controller('internal/v1/editorial')
@ApiExcludeController()
export class InternalEditorialController {
  constructor(
    @Inject(WORKER_SECRET_TOKEN) private readonly secret: string,
    @Inject(EDITORIAL_EVENT_PROCESSOR_TOKEN) private readonly processor: EditorialEventProcessor,
    @Inject(NewsSelectionUseCases) private readonly newsSelection: NewsSelectionUseCases,
  ) {}

  private assertWorkerSecret(supplied?: string): void {
    const expected = Buffer.from(this.secret);
    const actual = Buffer.from(supplied ?? '');
    if (
      expected.length < 32 ||
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      throw new ForbiddenException();
    }
  }

  @Post('process-events')
  async process(@Headers('x-orbyze-worker-secret') supplied?: string) {
    this.assertWorkerSecret(supplied);
    let result = await this.processor.processPendingEvents({ limit: 10 });
    // Falhas antigas não podem impedir que novas publicações sejam indexadas.
    if (result.scanned === 0) {
      result = await this.processor.processPendingEvents({ includeFailed: true, limit: 10 });
    }
    return { busy: false, scanned: result.scanned, failedEvents: result.failedEvents };
  }

  @Post('refresh-news-selection')
  async refreshNewsSelection(@Headers('x-orbyze-worker-secret') supplied?: string) {
    this.assertWorkerSecret(supplied);
    return this.newsSelection.recomputeSelection({ reason: 'worker_scheduled_refresh' });
  }
}
