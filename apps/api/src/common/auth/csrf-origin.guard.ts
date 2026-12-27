import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { ApiDomainError } from '../api-error.js';
import type { AuthenticatedHttpRequest } from './auth.decorators.js';

export const TRUSTED_ORIGINS_TOKEN = Symbol('TRUSTED_ORIGINS_TOKEN');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function normalizeOrigin(raw: string): string | null {
  try {
    return new URL(raw).origin.toLowerCase();
  } catch {
    return null;
  }
}

function readSingleHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | null {
  const value = headers[name] ?? headers[name.toLowerCase()];
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'string') {
    const trimmed = value[0].trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  private readonly allowedOrigins: Set<string>;

  constructor(
    @Inject(TRUSTED_ORIGINS_TOKEN)
    trustedOrigins: readonly string[],
  ) {
    this.allowedOrigins = new Set(
      trustedOrigins
        .map((origin) => normalizeOrigin(origin))
        .filter((origin): origin is string => origin !== null),
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedHttpRequest>();
    if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const secFetchSite = readSingleHeader(request.headers, 'sec-fetch-site')?.toLowerCase();
    if (secFetchSite === 'cross-site') {
      throw new ApiDomainError({
        code: 'CSRF_ORIGIN_REJECTED',
        message: 'Requisição de escrita bloqueada por política de origem (CSRF).',
        statusCode: 403,
      });
    }

    const originHeader = readSingleHeader(request.headers, 'origin');
    if (originHeader) {
      const normalized = normalizeOrigin(originHeader);
      if (!normalized || !this.allowedOrigins.has(normalized)) {
        throw new ApiDomainError({
          code: 'CSRF_ORIGIN_REJECTED',
          message: 'Origem não autorizada para operação de escrita.',
          statusCode: 403,
        });
      }
      return true;
    }

    const refererHeader = readSingleHeader(request.headers, 'referer');
    if (refererHeader) {
      const normalized = normalizeOrigin(refererHeader);
      if (!normalized || !this.allowedOrigins.has(normalized)) {
        throw new ApiDomainError({
          code: 'CSRF_ORIGIN_REJECTED',
          message: 'Origem de referência não autorizada para operação de escrita.',
          statusCode: 403,
        });
      }
    }

    return true;
  }
}
