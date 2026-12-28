import { timingSafeEqual } from 'node:crypto';
import { Controller, ForbiddenException, Headers, Inject, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import {
  EDITORIAL_EVENT_PROCESSOR_TOKEN,
  type EditorialEventProcessor,
} from '../application/editorial-admin.port.js';

export const WORKER_SECRET_TOKEN = Symbol('WORKER_SECRET_TOKEN');

@Controller('internal/v1/editorial')
@ApiExcludeController()
export class InternalEditorialController {
  constructor(
    @Inject(WORKER_SECRET_TOKEN) private readonly secret: string,
    @Inject(EDITORIAL_EVENT_PROCESSOR_TOKEN) private readonly processor: EditorialEventProcessor,
  ) {}

  @Post('process-events')
  async process(@Headers('x-orbyze-worker-secret') supplied?: string) {
    const expected = Buffer.from(this.secret);
    const actual = Buffer.from(supplied ?? '');
    if (
      expected.length < 32 ||
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      throw new ForbiddenException();
    }
    let result = await this.processor.processPendingEvents({ limit: 10 });
    // Falhas antigas não podem impedir que novas publicações sejam indexadas.
    if (result.scanned === 0) {
      result = await this.processor.processPendingEvents({ includeFailed: true, limit: 10 });
    }
    return { busy: false, scanned: result.scanned, failedEvents: result.failedEvents };
  }
}
