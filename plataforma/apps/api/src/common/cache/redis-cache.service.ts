import type { OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';

export interface RedisCacheOptions {
  readonly enabled: boolean;
  readonly redisUrl?: string;
  readonly keyPrefix: string;
  readonly defaultTtlSeconds: number;
}

/**
 * Cache Redis distribuído com coalescência em memória (singleflight) para evitar
 * requisições duplicadas simultâneas (cache stampede) no PostgreSQL.
 */
export class RedisCacheService implements OnModuleDestroy {
  private readonly redis: Redis | null;
  private readonly keyPrefix: string;
  private readonly enabled: boolean;
  private readonly defaultTtlSeconds: number;
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly localL1 = new Map<string, { value: string; expiresAt: number }>();

  constructor(options: RedisCacheOptions) {
    this.enabled = options.enabled;
    this.keyPrefix = options.keyPrefix;
    this.defaultTtlSeconds = options.defaultTtlSeconds;

    if (options.enabled && options.redisUrl) {
      this.redis = new Redis(options.redisUrl, {
        lazyConnect: true,
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        connectTimeout: 800,
      });
      this.redis.on('error', () => {
        // Fallback silencioso para não derrubar leituras públicas se o Redis oscilar.
      });
    } else {
      this.redis = null;
    }
  }

  private buildKey(key: string): string {
    return `${this.keyPrefix}:httpcache:${key}`;
  }

  async getOrComputeJson<T>(
    key: string,
    compute: () => Promise<T>,
    ttlSeconds = this.defaultTtlSeconds,
    shouldCache: (value: T) => boolean = () => true,
  ): Promise<{ value: T; cacheStatus: 'HIT' | 'MISS' | 'BYPASS' }> {
    if (!this.enabled) {
      return { value: await compute(), cacheStatus: 'BYPASS' };
    }

    const fullKey = this.buildKey(key);
    const now = Date.now();
    const l1Hit = this.localL1.get(fullKey);
    if (l1Hit && l1Hit.expiresAt > now) {
      return { value: JSON.parse(l1Hit.value) as T, cacheStatus: 'HIT' };
    }

    if (this.redis) {
      try {
        if (this.redis.status === 'wait') {
          await this.redis.connect();
        }
        const raw = await this.redis.get(fullKey);
        if (raw !== null) {
          this.setL1(fullKey, raw, Math.min(ttlSeconds, 5));
          return { value: JSON.parse(raw) as T, cacheStatus: 'HIT' };
        }
      } catch {
        // Segue para compute com coalescência em memória.
      }
    }

    const existingFlight = this.inFlight.get(fullKey) as Promise<T> | undefined;
    if (existingFlight) {
      return { value: await existingFlight, cacheStatus: 'HIT' };
    }

    const flight = compute()
      .then(async (result) => {
        if (shouldCache(result)) {
          const serialized = JSON.stringify(result);
          this.setL1(fullKey, serialized, Math.min(ttlSeconds, 5));
          if (this.redis) {
            try {
              if (this.redis.status === 'wait') {
                await this.redis.connect();
              }
              await this.redis.set(fullKey, serialized, 'EX', ttlSeconds);
            } catch {
              // Falha ao gravar no Redis não impede a resposta ao cliente.
            }
          }
        }
        return result;
      })
      .finally(() => {
        this.inFlight.delete(fullKey);
      });

    this.inFlight.set(fullKey, flight);
    return { value: await flight, cacheStatus: 'MISS' };
  }

  private setL1(key: string, value: string, ttlSeconds: number): void {
    if (this.localL1.size > 500) {
      const firstKey = this.localL1.keys().next().value;
      if (firstKey) {
        this.localL1.delete(firstKey);
      }
    }
    this.localL1.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async invalidateAll(): Promise<void> {
    this.localL1.clear();
    if (!this.redis) {
      return;
    }
    try {
      if (this.redis.status === 'wait') {
        await this.redis.connect();
      }
      const pattern = `${this.keyPrefix}:httpcache:*`;
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          await this.redis.del(...keys);
        }
      } while (cursor !== '0');
    } catch {
      // Ignora erro de invalidação quando Redis não está acessível.
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit().catch(() => this.redis?.disconnect());
    }
  }
}
