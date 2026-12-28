import crypto from 'node:crypto';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ApiDomainError, type ApiErrorPayload } from './api-error.js';
import type { RequestWithContext } from './request-context.middleware.js';

interface ExpressLikeResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<RequestWithContext>();
    const res = ctx.getResponse<ExpressLikeResponse>();

    const requestId = req.requestId ?? crypto.randomUUID();
    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);

    if (exception instanceof ApiDomainError) {
      req.errorCode = exception.code;
      const payload: ApiErrorPayload = {
        code: exception.code,
        message: exception.message,
        requestId,
        ...(exception.details && exception.details.length > 0
          ? { details: exception.details }
          : {}),
        ...(exception.currentVersion !== undefined
          ? { currentVersion: exception.currentVersion }
          : {}),
        ...(exception.currentSnapshot !== undefined
          ? { currentSnapshot: exception.currentSnapshot }
          : {}),
        ...(exception.cyclePath !== undefined ? { cyclePath: exception.cyclePath } : {}),
        ...(exception.retryAfterSeconds !== undefined
          ? { retryAfterSeconds: exception.retryAfterSeconds }
          : {}),
      };
      if (exception.retryAfterSeconds !== undefined) {
        res.setHeader('Retry-After', String(exception.retryAfterSeconds));
        res.setHeader('x-retry-after', String(exception.retryAfterSeconds));
      }
      res.status(exception.statusCode).json(payload);
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const code = status === 404 ? 'NOT_FOUND' : status === 400 ? 'BAD_REQUEST' : 'HTTP_ERROR';
      req.errorCode = code;
      const payload: ApiErrorPayload = {
        code,
        message:
          status === 404
            ? 'Recurso não encontrado.'
            : typeof exception.message === 'string' && exception.message.length > 0
              ? exception.message
              : 'Requisição inválida.',
        requestId,
      };
      res.status(status).json(payload);
      return;
    }

    req.errorCode = 'INTERNAL_ERROR';
    const payload: ApiErrorPayload = {
      code: 'INTERNAL_ERROR',
      message: 'Erro interno inesperado ao processar a requisição.',
      requestId,
    };
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(payload);
  }
}
