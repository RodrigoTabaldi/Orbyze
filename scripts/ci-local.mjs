import { Client } from 'pg';
import { getMergedLocalEnv } from './lib/env-loader.mjs';
import { runCommand } from './lib/exec.mjs';
import { cleanupTestResources } from './test-cleanup.mjs';

const DEFAULT_ADMIN_DB = 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev';
const DEFAULT_REDIS = 'redis://127.0.0.1:6379/0';

function replaceDatabaseName(urlString, newDbName) {
  const parsed = new URL(urlString);
  parsed.pathname = `/${newDbName}`;
  return parsed.toString();
}

async function main() {
  const env = getMergedLocalEnv();
  const adminUrl = env.DATABASE_URL?.trim() || DEFAULT_ADMIN_DB;
  const redisUrl = env.REDIS_URL?.trim() || DEFAULT_REDIS;
  const runSuffix = `ci_${Date.now()}`;
  const ephemeralDbName = `orbyze_test_${runSuffix}`;
  const ephemeralDbUrl = replaceDatabaseName(adminUrl, ephemeralDbName);
  const ephemeralRedisPrefix = `orbyze:test:${runSuffix}`;

  const client = new Client({ connectionString: adminUrl, connectionTimeoutMillis: 2000 });
  await client.connect();
  try {
    await client.query(`CREATE DATABASE "${ephemeralDbName}"`);
    console.log(`[ci:local] Banco efêmero "${ephemeralDbName}" criado.`);
  } finally {
    await client.end().catch(() => {});
  }

  const ciEnv = {
    ...process.env,
    NODE_ENV: 'test',
    ORBYZE_LOAD_ENV_FILE: 'false',
    DATABASE_URL: ephemeralDbUrl,
    DATABASE_MIGRATION_URL: ephemeralDbUrl,
    REDIS_URL: redisUrl,
    REDIS_KEY_PREFIX: ephemeralRedisPrefix,
    API_INTERNAL_URL: 'http://127.0.0.1:3001',
    AUTH_GOOGLE_ENABLED: 'false',
    AI_PROVIDER_ENABLED: 'false',
  };

  try {
    await runCommand('pnpm', ['run', 'setup:local'], {
      env: ciEnv,
      label: 'CI local (1/7): setup:local (uv.lock)',
    });
    await runCommand('pnpm', ['run', 'db:check-pgvector'], {
      env: ciEnv,
      label: 'CI local (2/7): validação de pgvector no banco efêmero',
    });
    await runCommand('pnpm', ['run', 'db:generate'], {
      env: ciEnv,
      label: 'CI local (3/7): geração do Prisma Client',
    });
    await runCommand('pnpm', ['run', 'db:migrate:deploy'], {
      env: ciEnv,
      label: 'CI local (4/7): aplicação das migrações Prisma em banco vazio',
    });
    await runCommand('pnpm', ['run', 'env:doctor'], {
      env: ciEnv,
      label: 'CI local (5/7): diagnóstico de ambiente e dependências',
    });
    await runCommand('pnpm', ['run', 'check'], {
      env: ciEnv,
      label: 'CI local (6/7): fronteiras, contratos, lint, tipos e testes TS/Python',
    });
    await runCommand('pnpm', ['run', 'test:db'], {
      env: ciEnv,
      label: 'CI local (6b/7): testes de integridade, restrições SQL, seed e Prisma',
    });
    await runCommand('pnpm', ['run', 'build'], {
      env: ciEnv,
      label: 'CI local (7/7): compilação de produção e validação de imports Python',
    });
    console.log('\n[ci:local] OK — pipeline local concluído com sucesso.');
  } finally {
    await cleanupTestResources({
      adminDatabaseUrl: adminUrl,
      targetDbName: ephemeralDbName,
      redisUrl,
      redisPrefix: ephemeralRedisPrefix,
      nodeEnv: 'test',
    });
  }
}

main().catch((error) => {
  console.error(`\n[ci:local] FALHA: ${error.message}`);
  process.exit(1);
});
