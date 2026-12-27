import { pathToFileURL } from 'node:url';
import { Redis } from 'ioredis';
import { Client } from 'pg';
import { getMergedLocalEnv } from './lib/env-loader.mjs';

const ALLOWED_LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', 'postgres', 'redis']);
const TEST_DB_NAME_PATTERN = /^[a-z0-9_]+_test(_[a-z0-9_]+)?$/;
const TEST_REDIS_PREFIX_PATTERN = /^orbyze:test:[a-z0-9:_-]+$/i;

/**
 * Trava de segurança que impede limpeza em bancos sem sufixo _test ou ambientes externos.
 * @param {{ nodeEnv?: string; databaseUrl?: string; targetDbName?: string; redisUrl?: string; redisPrefix?: string }} opts
 */
export function assertSafeTestCleanupTarget(opts) {
  if (opts.nodeEnv === 'production') {
    throw new Error('Limpeza bloqueada: ambiente NODE_ENV=production não é permitido.');
  }

  if (opts.databaseUrl) {
    const parsed = new URL(opts.databaseUrl);
    if (!ALLOWED_LOCAL_HOSTS.has(parsed.hostname)) {
      throw new Error(
        `Limpeza bloqueada: host externo "${parsed.hostname}" não permitido para limpeza de testes.`,
      );
    }
    const dbName = opts.targetDbName ?? parsed.pathname.replace(/^\/+/, '');
    if (!TEST_DB_NAME_PATTERN.test(dbName)) {
      throw new Error(
        `Limpeza bloqueada: banco "${dbName}" não possui o sufixo obrigatório "_test".`,
      );
    }
  }

  if (opts.redisPrefix) {
    if (!TEST_REDIS_PREFIX_PATTERN.test(opts.redisPrefix)) {
      throw new Error(
        `Limpeza bloqueada: prefixo Redis "${opts.redisPrefix}" deve iniciar com "orbyze:test:".`,
      );
    }
    if (opts.redisUrl) {
      const parsedRedis = new URL(opts.redisUrl);
      if (!ALLOWED_LOCAL_HOSTS.has(parsedRedis.hostname)) {
        throw new Error(
          `Limpeza bloqueada: host Redis externo "${parsedRedis.hostname}" não é permitido.`,
        );
      }
    }
  }
}

export async function cleanupTestResources({
  adminDatabaseUrl,
  targetDbName,
  redisUrl,
  redisPrefix,
  nodeEnv = process.env.NODE_ENV,
}) {
  assertSafeTestCleanupTarget({
    nodeEnv,
    databaseUrl: adminDatabaseUrl,
    targetDbName,
    redisUrl,
    redisPrefix,
  });

  if (adminDatabaseUrl && targetDbName) {
    const client = new Client({
      connectionString: adminDatabaseUrl,
      connectionTimeoutMillis: 2000,
    });
    try {
      await client.connect();
      await client.query(
        'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
        [targetDbName],
      );
      await client.query(`DROP DATABASE IF EXISTS "${targetDbName}"`);
      console.log(`[test:cleanup] Banco de teste "${targetDbName}" removido com segurança.`);
    } finally {
      await client.end().catch(() => {});
    }
  }

  if (redisUrl && redisPrefix) {
    const redis = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      retryStrategy: () => null,
    });
    redis.on('error', () => {});
    try {
      await redis.connect();
      let cursor = '0';
      let deleted = 0;
      do {
        const [nextCursor, keys] = await redis.scan(
          cursor,
          'MATCH',
          `${redisPrefix}*`,
          'COUNT',
          200,
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          deleted += await redis.del(...keys);
        }
      } while (cursor !== '0');
      console.log(
        `[test:cleanup] Namespace Redis "${redisPrefix}" limpo (${deleted} chave(s) removida(s)).`,
      );
    } finally {
      await redis.quit().catch(() => redis.disconnect());
    }
  }
}

function getArg(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return undefined;
  }
  return process.argv[index + 1];
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  const env = getMergedLocalEnv();
  const targetDbName = getArg('--drop-db');
  const redisPrefix = getArg('--redis-prefix') ?? env.TEST_REDIS_KEY_PREFIX;
  const adminDatabaseUrl =
    getArg('--admin-db-url') ??
    env.DATABASE_URL ??
    'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev';
  const redisUrl = env.REDIS_URL ?? 'redis://127.0.0.1:6379/0';

  cleanupTestResources({
    adminDatabaseUrl: targetDbName ? adminDatabaseUrl : undefined,
    targetDbName,
    redisUrl: redisPrefix ? redisUrl : undefined,
    redisPrefix,
    nodeEnv: env.NODE_ENV,
  }).catch((error) => {
    console.error(`[test:cleanup] ${error.message}`);
    process.exit(1);
  });
}
