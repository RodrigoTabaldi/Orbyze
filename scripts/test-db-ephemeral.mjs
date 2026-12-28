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
  const jestExtraArgs = process.argv.slice(2);
  const env = getMergedLocalEnv();
  const adminUrl = env.DATABASE_URL?.trim() || DEFAULT_ADMIN_DB;
  const redisUrl = env.REDIS_URL?.trim() || DEFAULT_REDIS;
  const suffix = `db_${Date.now()}`;
  const dbName = `orbyze_test_${suffix}`;
  const dbUrl = replaceDatabaseName(adminUrl, dbName);
  const redisPrefix = `orbyze:test:${suffix}`;

  const client = new Client({ connectionString: adminUrl, connectionTimeoutMillis: 3000 });
  await client.connect();
  try {
    await client.query(`CREATE DATABASE "${dbName}"`);
  } finally {
    await client.end().catch(() => {});
  }

  const testEnv = {
    ...process.env,
    NODE_ENV: 'test',
    ORBYZE_LOAD_ENV_FILE: 'false',
    DATABASE_URL: dbUrl,
    DATABASE_MIGRATION_URL: dbUrl,
    REDIS_URL: redisUrl,
    REDIS_KEY_PREFIX: redisPrefix,
  };

  try {
    await runCommand('pnpm', ['run', 'db:migrate:deploy'], {
      env: testEnv,
      label: 'Aplicar migrações Prisma no banco efêmero de testes',
    });
    await runCommand(
      'pnpm',
      [
        '--filter',
        '@orbyze/api',
        'run',
        'test:db',
        ...(jestExtraArgs.length > 0 ? ['--', ...jestExtraArgs] : []),
      ],
      {
        env: testEnv,
        label: 'Executar suíte test:db (integridade + Better Auth + permissões)',
      },
    );
  } finally {
    await cleanupTestResources({
      adminDatabaseUrl: adminUrl,
      targetDbName: dbName,
      redisUrl,
      redisPrefix,
      nodeEnv: 'test',
    });
  }
}

main().catch((error) => {
  console.error('[test:db:ephemeral] FALHA:', error instanceof Error ? error.message : error);
  process.exit(1);
});
