import { Client } from 'pg';
import { getMergedLocalEnv } from './lib/env-loader.mjs';
import { runCommand } from './lib/exec.mjs';

const DEFAULT_DEV_DB_URL = 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev';

const INTEGRITY_QUERY = `
SELECT
  (SELECT COUNT(*) FROM contents WHERE kind = 'ARTICLE' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_published_articles,
  (SELECT COUNT(*) FROM contents WHERE kind = 'ARTICLE' AND status = 'DRAFT' AND origin = 'DEMO_SEED')::int AS demo_draft_articles,
  (SELECT COUNT(*) FROM contents WHERE kind = 'CONCEPT' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_concepts,
  (SELECT COUNT(*) FROM contents WHERE kind = 'GUIDE' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_guides,
  (SELECT COUNT(*) FROM contents WHERE kind = 'EXERCISE' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_exercises,
  (SELECT COUNT(*) FROM contents WHERE kind = 'TOOL' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_tools,
  (SELECT COUNT(*) FROM lessons l WHERE l.kind = 'WORKED_EXAMPLE')::int AS worked_examples,
  (SELECT COUNT(*) FROM guide_exercises)::int AS guide_exercise_links,
  (SELECT COUNT(*) FROM concept_edges)::int AS concept_edges,
  (SELECT COUNT(*) FROM contents c
    LEFT JOIN content_revisions cr ON cr.id = c.published_revision_id AND cr.content_id = c.id
    WHERE c.status = 'PUBLISHED' AND cr.id IS NULL)::int AS orphan_published_revisions,
  (SELECT COUNT(*) FROM contents c
    LEFT JOIN content_revisions cr ON cr.id = c.draft_revision_id AND cr.content_id = c.id
    WHERE c.draft_revision_id IS NOT NULL AND cr.id IS NULL)::int AS orphan_draft_revisions,
  (SELECT COUNT(*) FROM concept_edges ce WHERE ce.from_id = ce.to_id)::int AS self_loop_edges,
  (SELECT COUNT(*) FROM guide_exercises ge WHERE ge.position <= 0)::int AS invalid_guide_exercise_positions,
  (SELECT COUNT(*) FROM exercise_revisions er
    LEFT JOIN exercise_answer_keys ak ON ak.exercise_revision_id = er.revision_id
    WHERE ak.exercise_revision_id IS NULL)::int AS exercises_missing_answer_key,
  (SELECT COUNT(*) FROM attempts a
    LEFT JOIN content_revisions cr ON cr.id = a.exercise_revision_id AND cr.content_id = a.exercise_content_id
    WHERE cr.id IS NULL)::int AS orphan_attempts;
`;

async function verifyIntegrity(databaseUrl) {
  const client = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 3000 });
  await client.connect();
  try {
    const result = await client.query(INTEGRITY_QUERY);
    const row = result.rows[0];
    console.log(JSON.stringify({ status: 'checked', integrity: row }, null, 2));

    const anomalyKeys = [
      'orphan_published_revisions',
      'orphan_draft_revisions',
      'self_loop_edges',
      'invalid_guide_exercise_positions',
      'exercises_missing_answer_key',
      'orphan_attempts',
    ];
    const failures = anomalyKeys.filter((key) => Number(row[key]) !== 0);
    if (failures.length > 0) {
      throw new Error(`Anomalias de integridade detectadas: ${failures.join(', ')}`);
    }
    console.log('[db:verify] OK — integridade referencial confirmada sem órfãos ou anomalias.');
  } finally {
    await client.end().catch(() => {});
  }
}

async function main() {
  const action = process.argv[2];
  const mergedEnv = getMergedLocalEnv();

  if (action === 'generate') {
    const env = {
      ...process.env,
      DATABASE_URL: mergedEnv.DATABASE_URL?.trim() || DEFAULT_DEV_DB_URL,
    };
    await runCommand(
      'pnpm',
      ['--filter', '@orbyze/api', 'exec', 'prisma', 'generate', '--schema=prisma/schema.prisma'],
      { env, label: 'Geração do Prisma Client (@orbyze/api)' },
    );
    return;
  }

  if (action === 'migrate-deploy') {
    const migrationUrl =
      mergedEnv.DATABASE_MIGRATION_URL?.trim() ||
      mergedEnv.DATABASE_URL?.trim() ||
      DEFAULT_DEV_DB_URL;
    const env = {
      ...process.env,
      DATABASE_URL: migrationUrl,
    };
    await runCommand(
      'pnpm',
      [
        '--filter',
        '@orbyze/api',
        'exec',
        'prisma',
        'migrate',
        'deploy',
        '--schema=prisma/schema.prisma',
      ],
      { env, label: 'Aplicação de migrações Prisma (migrate deploy)' },
    );
    return;
  }

  if (action === 'seed') {
    const nodeEnv = (mergedEnv.NODE_ENV || 'development').trim().toLowerCase();
    if (nodeEnv === 'production') {
      throw new Error(
        'db:seed bloqueado em produção (NODE_ENV=production). A carga de demonstração só é permitida em development e test.',
      );
    }
    const dbUrl = mergedEnv.DATABASE_URL?.trim() || DEFAULT_DEV_DB_URL;
    const env = {
      ...process.env,
      NODE_ENV: nodeEnv,
      DATABASE_URL: dbUrl,
    };
    await runCommand('pnpm', ['--filter', '@orbyze/api', 'exec', 'tsx', 'prisma/seed.ts'], {
      env,
      label: 'Carga de demonstração determinística (seed transacional)',
    });
    return;
  }

  if (action === 'verify') {
    const dbUrl = mergedEnv.DATABASE_URL?.trim() || DEFAULT_DEV_DB_URL;
    await verifyIntegrity(dbUrl);
    return;
  }

  console.error('Uso: node ops/scripts/db-prisma.mjs <generate|migrate-deploy|seed|verify>');
  process.exit(1);
}

main().catch((error) => {
  console.error(`\n[db] FALHA: ${error.message}`);
  process.exit(1);
});
