import { Redis } from 'ioredis';
import { Client } from 'pg';
import { getMergedLocalEnv } from './lib/env-loader.mjs';

const DEFAULTS = {
  DATABASE_URL: 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev',
  REDIS_URL: 'redis://127.0.0.1:6379/0',
  MAILPIT_UI_PORT: '8025',
  API_INTERNAL_URL: 'http://127.0.0.1:3001',
};

async function probePostgres(connectionString) {
  const client = new Client({ connectionString, connectionTimeoutMillis: 2000 });
  try {
    await client.connect();
    const res = await client.query(
      "SELECT name, installed_version FROM pg_available_extensions WHERE name = 'vector'",
    );
    const hasVector = res.rowCount > 0;
    return {
      ok: hasVector,
      detail: hasVector
        ? `conectado (pgvector disponível: ${res.rows[0].installed_version ?? 'sim'})`
        : 'conectado, mas extensão pgvector ausente',
    };
  } catch {
    return { ok: false, detail: 'indisponível (verifique pnpm infra:up)' };
  } finally {
    await client.end().catch(() => {});
  }
}

async function probeRedis(redisUrl) {
  const redis = new Redis(redisUrl, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 0,
    connectTimeout: 2000,
    retryStrategy: () => null,
  });
  redis.on('error', () => {});
  try {
    await redis.connect();
    const pong = await redis.ping();
    return {
      ok: pong === 'PONG',
      detail: pong === 'PONG' ? 'conectado (PONG)' : 'resposta inesperada',
    };
  } catch {
    return { ok: false, detail: 'indisponível (verifique pnpm infra:up)' };
  } finally {
    await redis.quit().catch(() => redis.disconnect());
  }
}

async function probeMailpit(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/livez`, {
      signal: AbortSignal.timeout(2000),
    });
    return {
      ok: res.ok,
      detail: res.ok ? `pronto (HTTP ${res.status})` : `HTTP ${res.status}`,
    };
  } catch {
    return { ok: false, detail: 'indisponível (opcional no CI; em dev use pnpm infra:up)' };
  }
}

async function main() {
  const env = getMergedLocalEnv();
  const requireMailpit = process.argv.includes('--require-mailpit');

  const configChecks = [
    { name: 'DATABASE_URL', present: Boolean(env.DATABASE_URL?.trim()), required: true },
    { name: 'REDIS_URL', present: Boolean(env.REDIS_URL?.trim()), required: true },
    { name: 'REDIS_KEY_PREFIX', present: Boolean(env.REDIS_KEY_PREFIX?.trim()), required: false },
    { name: 'API_INTERNAL_URL', present: Boolean(env.API_INTERNAL_URL?.trim()), required: false },
    {
      name: 'AUTH_GOOGLE_ENABLED (desativado por padrão)',
      present: (env.AUTH_GOOGLE_ENABLED ?? 'false') === 'false',
      required: false,
    },
    {
      name: 'AI_PROVIDER_ENABLED (desativado por padrão)',
      present: (env.AI_PROVIDER_ENABLED ?? 'false') === 'false',
      required: false,
    },
  ];

  console.log('[env:doctor] Verificação de configuração (valores ocultados por segurança):');
  for (const item of configChecks) {
    const state = item.present ? 'OK' : item.required ? 'USANDO PADRÃO DEV' : 'PADRÃO';
    console.log(`  - ${item.name}: ${state}`);
  }

  const [pg, redis, mailpit] = await Promise.all([
    probePostgres(env.DATABASE_URL?.trim() || DEFAULTS.DATABASE_URL),
    probeRedis(env.REDIS_URL?.trim() || DEFAULTS.REDIS_URL),
    probeMailpit(env.MAILPIT_UI_PORT?.trim() || DEFAULTS.MAILPIT_UI_PORT),
  ]);

  console.log('[env:doctor] Verificação de dependências (sondagens paralelas <= 2s):');
  console.log(`  - postgres (pgvector): ${pg.ok ? 'UP' : 'DOWN'} — ${pg.detail}`);
  console.log(`  - redis (filas):       ${redis.ok ? 'UP' : 'DOWN'} — ${redis.detail}`);
  console.log(`  - mailpit (e-mails):   ${mailpit.ok ? 'UP' : 'DOWN'} — ${mailpit.detail}`);

  const failed = !pg.ok || !redis.ok || (requireMailpit && !mailpit.ok);
  if (failed) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(`[env:doctor] Erro inesperado: ${error.message}`);
  process.exit(1);
});
