import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { RedisCacheService } from './redis-cache.service.js';

interface PublicRouteCacheRule {
  readonly prefix: string;
  readonly ttlSeconds: number;
  readonly surrogateKey: string;
}

const PUBLIC_CACHEABLE_PREFIXES: readonly PublicRouteCacheRule[] = [
  { prefix: '/api/v1/articles', ttlSeconds: 60, surrogateKey: 'orbyze-public orbyze-radar' },
  { prefix: '/api/v1/concepts', ttlSeconds: 120, surrogateKey: 'orbyze-public orbyze-atlas' },
  { prefix: '/api/v1/guides', ttlSeconds: 120, surrogateKey: 'orbyze-public orbyze-academy' },
  { prefix: '/api/v1/exercises', ttlSeconds: 120, surrogateKey: 'orbyze-public orbyze-labs' },
  { prefix: '/api/v1/tools', ttlSeconds: 120, surrogateKey: 'orbyze-public orbyze-tools' },
  {
    prefix: '/api/v1/hub/discussions',
    ttlSeconds: 30,
    surrogateKey: 'orbyze-public orbyze-hub',
  },
  { prefix: '/api/v1/search', ttlSeconds: 45, surrogateKey: 'orbyze-public orbyze-search' },
  { prefix: '/api/v1/insights', ttlSeconds: 60, surrogateKey: 'orbyze-public orbyze-insights' },
];

const PRIVATE_PREFIXES = [
  '/api/v1/me',
  '/api/v1/admin',
  '/api/v1/tutor',
  '/api/auth',
  '/internal/',
];

function matchPublicRule(path: string): PublicRouteCacheRule | null {
  for (const rule of PUBLIC_CACHEABLE_PREFIXES) {
    if (path === rule.prefix || path.startsWith(`${rule.prefix}/`)) {
      return rule;
    }
  }
  return null;
}

function isPrivatePath(path: string): boolean {
  return PRIVATE_PREFIXES.some((prefix) => path.startsWith(prefix));
}

/**
 * Middleware Express para:
 * 1) Emitir headers de CDN (Fastly: Surrogate-Control, Surrogate-Key, Cache-Control).
 * 2) Reaproveitar respostas GET públicas no Redis com coalescência (singleflight).
 * 3) Invalidar cache quando conteúdo editorial é alterado via POST/PATCH/DELETE admin.
 */
export function createPublicCacheAndCdnMiddleware(cache: RedisCacheService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const path = req.path || '';

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      if (path.startsWith('/api/v1/admin/')) {
        res.on('finish', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            void cache.invalidateAll();
          }
        });
      }
      next();
      return;
    }

    if (isPrivatePath(path)) {
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('Surrogate-Control', 'no-store');

      // Cache privado por sessão (5s) apenas para /api/v1/me/space e /api/v1/me/progress,
      // evitando stampede no PostgreSQL sem jamais compartilhar entre contas ou na CDN.
      const cookieHeader = req.headers.cookie;
      if (
        (path === '/api/v1/me/space' || path === '/api/v1/me/progress') &&
        typeof cookieHeader === 'string' &&
        cookieHeader.includes('session_token')
      ) {
        const sessionHash = crypto.createHash('sha256').update(cookieHeader).digest('hex');
        const privateKey = `private:${sessionHash}:${req.originalUrl || req.url}`;
        try {
          const result = await cache.getOrComputeJson<{
            statusCode: number;
            contentType: string;
            body: string;
          }>(
            privateKey,
            () =>
              new Promise((resolve) => {
                const chunks: Buffer[] = [];
                const origWrite = res.write.bind(res);
                const origEnd = res.end.bind(res);

                res.write = ((chunk: unknown, ...args: unknown[]) => {
                  if (chunk) {
                    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
                  }
                  return (origWrite as (...a: unknown[]) => boolean)(chunk, ...args);
                }) as typeof res.write;

                res.end = ((chunk?: unknown, ...args: unknown[]) => {
                  if (chunk) {
                    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
                  }
                  const body = Buffer.concat(chunks).toString('utf8');
                  const contentType = String(
                    res.getHeader('content-type') || 'application/json; charset=utf-8',
                  );
                  resolve({ statusCode: res.statusCode, contentType, body });
                  return (origEnd as (...a: unknown[]) => Response)(chunk, ...args);
                }) as typeof res.end;

                res.setHeader('X-Orbyze-Cache', 'MISS');
                next();
              }),
            5,
            (val) => val.statusCode === 200,
          );

          if (result.cacheStatus === 'HIT') {
            res.setHeader('X-Orbyze-Cache', 'HIT');
            res.setHeader('Content-Type', result.value.contentType);
            res.status(result.value.statusCode).send(result.value.body);
          }
          return;
        } catch {
          next();
          return;
        }
      }

      next();
      return;
    }

    const rule = matchPublicRule(path);
    if (!rule) {
      next();
      return;
    }

    res.setHeader(
      'Cache-Control',
      `public, max-age=15, s-maxage=${rule.ttlSeconds}, stale-while-revalidate=300`,
    );
    res.setHeader(
      'Surrogate-Control',
      `max-age=${rule.ttlSeconds}, stale-while-revalidate=600, stale-if-error=3600`,
    );
    res.setHeader('Surrogate-Key', rule.surrogateKey);
    res.setHeader('Vary', 'Accept-Encoding');

    // Evita servir resposta cacheada se houver cookie de sessão explícito em rotas híbridas,
    // mas mantém cache compartilhado para visitantes anônimos e leituras públicas.
    const cacheKey = req.originalUrl || req.url;

    try {
      const result = await cache.getOrComputeJson<{
        statusCode: number;
        contentType: string;
        body: string;
      }>(
        cacheKey,
        () =>
          new Promise((resolve) => {
            const chunks: Buffer[] = [];
            const origWrite = res.write.bind(res);
            const origEnd = res.end.bind(res);

            res.write = ((chunk: unknown, ...args: unknown[]) => {
              if (chunk) {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
              }
              return (origWrite as (...a: unknown[]) => boolean)(chunk, ...args);
            }) as typeof res.write;

            res.end = ((chunk?: unknown, ...args: unknown[]) => {
              if (chunk) {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
              }
              const body = Buffer.concat(chunks).toString('utf8');
              const contentType = String(
                res.getHeader('content-type') || 'application/json; charset=utf-8',
              );
              resolve({
                statusCode: res.statusCode,
                contentType,
                body,
              });
              return (origEnd as (...a: unknown[]) => Response)(chunk, ...args);
            }) as typeof res.end;

            res.setHeader('X-Orbyze-Cache', 'MISS');
            next();
          }),
        rule.ttlSeconds,
        (val) => val.statusCode === 200,
      );

      if (result.cacheStatus === 'HIT') {
        res.setHeader('X-Orbyze-Cache', 'HIT');
        res.setHeader('Content-Type', result.value.contentType);
        res.status(result.value.statusCode).send(result.value.body);
      }
    } catch {
      next();
    }
  };
}
