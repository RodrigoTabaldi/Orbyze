import type { OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import {
  COMMENT_RATE_WINDOW_SECONDS,
  MAX_COMMENTS_PER_MINUTE,
} from '../domain/discussion.entity.js';
import type {
  CommentRateLimitDecision,
  CommentRateLimiter,
} from '../application/rate-limiter.port.js';

export class InMemoryCommentRateLimiter implements CommentRateLimiter {
  private readonly timestampsByUser = new Map<string, number[]>();

  constructor(
    private readonly maxPerWindow = MAX_COMMENTS_PER_MINUTE,
    private readonly windowSeconds = COMMENT_RATE_WINDOW_SECONDS,
    private readonly nowMsFn: () => number = () => Date.now(),
  ) {}

  async consumeCommentSlot(userId: string): Promise<CommentRateLimitDecision> {
    const now = this.nowMsFn();
    const windowMs = this.windowSeconds * 1000;
    const cutoff = now - windowMs;
    const current = (this.timestampsByUser.get(userId) ?? []).filter((ts) => ts > cutoff);

    if (current.length >= this.maxPerWindow) {
      const oldest = current[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      this.timestampsByUser.set(userId, current);
      return {
        allowed: false,
        limit: this.maxPerWindow,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    current.push(now);
    this.timestampsByUser.set(userId, current);
    return {
      allowed: true,
      limit: this.maxPerWindow,
      remaining: Math.max(0, this.maxPerWindow - current.length),
      retryAfterSeconds: 0,
    };
  }
}

/**
 * Limitador deslizante de 5 publicações/minuto com Redis (e fallback seguro em memória
 * quando Redis não estiver configurado no ambiente de testes unitários/E2E sem infra).
 */
export class RedisCommentRateLimiter implements CommentRateLimiter, OnModuleDestroy {
  private readonly redis: Redis | null;
  private readonly fallback: InMemoryCommentRateLimiter;
  private readonly keyPrefix: string;
  private readonly maxPerWindow: number;

  constructor(options: {
    readonly redisUrl?: string;
    readonly keyPrefix?: string;
    readonly maxPerWindow?: number;
  }) {
    this.keyPrefix = options.keyPrefix?.trim() || 'orbyze';
    this.maxPerWindow = options.maxPerWindow ?? MAX_COMMENTS_PER_MINUTE;
    this.fallback = new InMemoryCommentRateLimiter(this.maxPerWindow);
    if (options.redisUrl) {
      this.redis = new Redis(options.redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 1000,
        enableReadyCheck: false,
      });
      this.redis.on('error', () => {
        // Fallback em memória evita falha silenciosa ou vazamento de erro não tratado.
      });
    } else {
      this.redis = null;
    }
  }

  async consumeCommentSlot(userId: string): Promise<CommentRateLimitDecision> {
    if (!this.redis) {
      return this.fallback.consumeCommentSlot(userId);
    }

    try {
      if (this.redis.status === 'wait') {
        await this.redis.connect();
      }

      const now = Date.now();
      const windowMs = COMMENT_RATE_WINDOW_SECONDS * 1000;
      const cutoff = now - windowMs;
      const key = `${this.keyPrefix}:community:comment-rl:${userId}`;
      const member = `${now}-${Math.random().toString(36).slice(2, 10)}`;

      const lua = `
        redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', tonumber(ARGV[1]))
        local count = redis.call('ZCARD', KEYS[1])
        if count >= tonumber(ARGV[3]) then
          local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
          return {0, count, oldest[2] or ARGV[2]}
        end
        redis.call('ZADD', KEYS[1], tonumber(ARGV[2]), ARGV[4])
        redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[5]))
        return {1, count + 1, 0}
      `;

      const res = (await this.redis.eval(
        lua,
        1,
        key,
        String(cutoff),
        String(now),
        String(this.maxPerWindow),
        member,
        String(windowMs + 5000),
      )) as [number, number, string | number];

      const allowed = Number(res[0]) === 1;
      const count = Number(res[1]);
      if (!allowed) {
        const oldestMs = Number(res[2]) || now;
        const retryAfterSeconds = Math.max(1, Math.ceil((oldestMs + windowMs - now) / 1000));
        return {
          allowed: false,
          limit: MAX_COMMENTS_PER_MINUTE,
          remaining: 0,
          retryAfterSeconds,
        };
      }

      return {
        allowed: true,
        limit: MAX_COMMENTS_PER_MINUTE,
        remaining: Math.max(0, MAX_COMMENTS_PER_MINUTE - count),
        retryAfterSeconds: 0,
      };
    } catch {
      return this.fallback.consumeCommentSlot(userId);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit().catch(() => {
        this.redis?.disconnect();
      });
    }
  }
}
