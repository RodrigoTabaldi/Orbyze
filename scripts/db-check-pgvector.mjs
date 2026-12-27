import { Client } from 'pg';
import { getMergedLocalEnv } from './lib/env-loader.mjs';

const DEFAULT_DEV_DB = 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev';

async function main() {
  const env = getMergedLocalEnv();
  const connectionString = env.DATABASE_URL || env.TEST_DATABASE_URL || DEFAULT_DEV_DB;

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 2000,
  });

  try {
    await client.connect();
    const result = await client.query(
      "SELECT name, default_version, installed_version FROM pg_available_extensions WHERE name = 'vector'",
    );

    if (result.rowCount === 0) {
      throw new Error(
        'Extensão "vector" (pgvector) não encontrada no catálogo pg_available_extensions.',
      );
    }

    const row = result.rows[0];
    if (!row.installed_version) {
      await client.query('CREATE EXTENSION IF NOT EXISTS vector');
    }

    const verified = await client.query(
      "SELECT extname, extversion FROM pg_extension WHERE extname = 'vector'",
    );
    const version = verified.rows[0]?.extversion ?? row.default_version;
    console.log(`[db:check-pgvector] OK — extensão "vector" disponível e ativa (v${version}).`);
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((error) => {
  console.error(`[db:check-pgvector] FALHA: ${error.message}`);
  process.exit(1);
});
