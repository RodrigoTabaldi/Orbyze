import crypto from 'node:crypto';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import {
  normalizeIncomingRequestId,
  sanitizeLogPayload,
  sanitizeUrlPath,
} from './log-sanitizer.js';

export interface RequestWithContext {
  method: string;
  originalUrl?: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  requestId?: string;
  errorCode?: string;
}

export interface ResponseWithContext {
  statusCode: number;
  setHeader(name: string, value: string): void;
  on(event: 'finish', listener: () => void): void;
}

export type StructuredLogWriter = (entry: Record<string, unknown>) => void;

const defaultLogWriter: StructuredLogWriter = (entry) => {
  if (process.env.NODE_ENV === 'test' && process.env.ORBYZE_LOG_IN_TESTS !== 'true') {
    return;
  }
  console.log(JSON.stringify(entry));
};

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(private readonly logWriter: StructuredLogWriter = defaultLogWriter) {}

  use(req: RequestWithContext, res: ResponseWithContext, next: () => void): void {
    const startNs = process.hrtime.bigint();
    const requestId =
      normalizeIncomingRequestId(req.headers['x-request-id']) ?? crypto.randomUUID();

    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      const entry = sanitizeLogPayload({
        level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
        event: 'http_request',
        timestamp: new Date().toISOString(),
        requestId,
        method: req.method,
        path: sanitizeUrlPath(req.originalUrl ?? req.url),
        statusCode: res.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
        ...(req.errorCode ? { errorCode: req.errorCode } : {}),
      });
      this.logWriter(entry);
    });

    next();
  }
}
