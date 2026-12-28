import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { Pool } from 'pg';
import type { QueueName } from '@orbyze/contracts/queues';
import type { ApiEnv } from '../config/env.js';

export const API_ENV_TOKEN = Symbol('API_ENV_TOKEN');
export const HEALTH_PROBES_TOKEN = Symbol('HEALTH_PROBES_TOKEN');

export interface DatabaseReadProbeResult {
  reachable: boolean;
  serverTimeUtc: string | null;
}

export interface EnqueueJobResult {
  jobId: string;
  queue: QueueName;
}

export interface HealthProbes {
  checkDatabase(timeoutMs: number): Promise<boolean>;
  checkQueue(timeoutMs: number): Promise<boolean>;
  readDatabaseProbe(timeoutMs: number): Promise<DatabaseReadProbeResult>;
  enqueueJob(queueName: QueueName, payload: unknown, timeoutMs: number): Promise<EnqueueJobResult>;
}

async function withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('PROBE_TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

@Injectable()
export class RuntimeDependenciesService implements HealthProbes, OnModuleDestroy {
  private readonly pgPool: Pool;
  private readonly redisClient: Redis;
  private readonly queues = new Map<QueueName, Queue>();
  private closed = false;

  constructor(@Inject(API_ENV_TOKEN) private readonly env: ApiEnv) {
    this.pgPool = new Pool({
      connectionString: env.DATABASE_URL,
      max: 10,
      connectionTimeoutMillis: Math.min(env.HEALTH_CHECK_TIMEOUT_MS, 2000),
      idleTimeoutMillis: 10_000,
    });
    // Evita crash por erro em cliente ocioso caso o PostgreSQL caia e volte.
    this.pgPool.on('error', () => {});

    this.redisClient = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: Math.min(env.HEALTH_CHECK_TIMEOUT_MS, 2000),
      retryStrategy: (attempt) => {
        if (this.closed) {
          return null;
        }
        return Math.min(attempt * 250, 1500);
      },
    });
    this.redisClient.on('error', () => {});
  }

  async checkDatabase(timeoutMs: number): Promise<boolean> {
    const bounded = Math.min(timeoutMs, 2000);
    try {
      await withTimeout(this.pgPool.query('SELECT 1'), bounded);
      return true;
    } catch {
      return false;
    }
  }

  async readDatabaseProbe(timeoutMs: number): Promise<DatabaseReadProbeResult> {
    const bounded = Math.min(timeoutMs, 2000);
    try {
      const result = await withTimeout(
        this.pgPool.query<{ now_utc: string }>(
          'SELECT to_char(NOW() AT TIME ZONE \'UTC\', \'YYYY-MM-DD"T"HH24:MI:SS"Z"\') AS now_utc',
        ),
        bounded,
      );
      return {
        reachable: true,
        serverTimeUtc: result.rows[0]?.now_utc ?? null,
      };
    } catch {
      return {
        reachable: false,
        serverTimeUtc: null,
      };
    }
  }

  async checkQueue(timeoutMs: number): Promise<boolean> {
    const bounded = Math.min(timeoutMs, 2000);
    try {
      if (this.redisClient.status === 'wait' || this.redisClient.status === 'end') {
        await withTimeout(this.redisClient.connect(), bounded);
      }
      const pong = await withTimeout(this.redisClient.ping(), bounded);
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  private getOrCreateQueue(queueName: QueueName): Queue {
    let queue = this.queues.get(queueName);
    if (!queue) {
      queue = new Queue(queueName, {
        connection: { url: this.env.REDIS_URL, enableOfflineQueue: false, maxRetriesPerRequest: 1 },
        prefix: this.env.REDIS_KEY_PREFIX,
      });
      queue.on('error', () => {});
      this.queues.set(queueName, queue);
    }
    return queue;
  }

  async enqueueJob(
    queueName: QueueName,
    payload: unknown,
    timeoutMs: number,
  ): Promise<EnqueueJobResult> {
    const bounded = Math.min(timeoutMs, 2000);
    const available = await this.checkQueue(bounded);
    if (!available) {
      throw new Error('QUEUE_UNAVAILABLE');
    }

    const queue = this.getOrCreateQueue(queueName);
    const job = await withTimeout(
      queue.add(queueName, payload, {
        removeOnComplete: 50,
        removeOnFail: 50,
      }),
      bounded,
    );

    return {
      jobId: String(job.id ?? 'unknown'),
      queue: queueName,
    };
  }

  async onModuleDestroy(): Promise<void> {
    this.closed = true;
    await Promise.allSettled([
      ...[...this.queues.values()].map((queue) => queue.close()),
      this.redisClient.quit().catch(() => this.redisClient.disconnect()),
      this.pgPool.end(),
    ]);
  }
}
