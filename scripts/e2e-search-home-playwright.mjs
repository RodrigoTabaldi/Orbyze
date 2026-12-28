import { spawn } from 'node:child_process';
import { Client } from 'pg';
import { getMergedLocalEnv } from './lib/env-loader.mjs';
import { REPO_ROOT, resolveSpawnTarget, runCommand } from './lib/exec.mjs';
import { cleanupTestResources } from './test-cleanup.mjs';

const DEFAULT_ADMIN_DB = 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev';
const DEFAULT_REDIS = 'redis://127.0.0.1:6379/0';

function replaceDatabaseName(urlString, newDbName) {
  const parsed = new URL(urlString);
  parsed.pathname = `/${newDbName}`;
  return parsed.toString();
}

async function waitForHttp(url, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) return;
    } catch {
      // Aguarda serviço subir
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Tempo limite aguardando ${url}`);
}

function spawnManaged(command, args, options) {
  const { bin, binArgs } = resolveSpawnTarget(command, args);
  const child = spawn(bin, binArgs, {
    cwd: options.cwd ?? REPO_ROOT,
    env: options.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout?.on('data', (chunk) => {
    if (options.name === 'web') {
      process.stdout.write(`[web] ${chunk.toString()}`);
    }
  });
  child.stderr?.on('data', (chunk) => {
    const text = chunk.toString();
    if (options.name === 'web' || text.includes('Error') || text.includes('FAILED')) {
      process.stderr.write(`[${options.name}:err] ${text}`);
    }
  });
  return child;
}

async function stopProcess(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32' && child.pid) {
    await new Promise((resolve) => {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      });
      killer.on('close', () => resolve());
      killer.on('error', () => resolve());
    });
    return;
  }
  child.kill('SIGTERM');
}

async function main() {
  const localEnv = getMergedLocalEnv();
  const baseDbUrl = localEnv.DATABASE_URL?.trim() || DEFAULT_ADMIN_DB;
  const redisUrl = localEnv.REDIS_URL?.trim() || DEFAULT_REDIS;
  const suffix = `${Date.now()}_${process.pid}`.slice(-13);
  const dbName = `orbyze_test_e2e_15_${suffix}`;
  const testDbUrl = replaceDatabaseName(baseDbUrl, dbName);
  const redisPrefix = `orbyze:test:e2e15_${suffix}`;

  const adminClient = new Client({ connectionString: baseDbUrl });
  await adminClient.connect();
  try {
    await adminClient.query(`CREATE DATABASE "${dbName}"`);
  } finally {
    await adminClient.end();
  }

  const sharedEnv = {
    ...localEnv,
    NODE_ENV: 'test',
    DATABASE_URL: testDbUrl,
    REDIS_URL: redisUrl,
    REDIS_KEY_PREFIX: redisPrefix,
    API_HOST: '127.0.0.1',
    API_PORT: '3211',
    API_INTERNAL_URL: 'http://127.0.0.1:3211',
    NEXT_PUBLIC_APP_URL: 'http://127.0.0.1:3265',
    APP_PUBLIC_URL: 'http://127.0.0.1:3265',
    AUTH_SECRET: localEnv.AUTH_SECRET || 'orbyze-e2e-stage15-secret-key-min-32-chars',
    AUTH_TRUSTED_ORIGINS: 'http://127.0.0.1:3265,http://127.0.0.1:3211',
    NEXT_DIST_DIR: '.next-e2e-15',
    PLAYWRIGHT_BASE_URL: 'http://127.0.0.1:3265',
  };

  let apiProc = null;
  let webProc = null;

  try {
    await runCommand('pnpm', ['--filter', '@orbyze/api', 'build'], {
      env: sharedEnv,
      label: 'Build @orbyze/api para E2E Etapa 15',
    });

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
      { env: sharedEnv, label: 'Aplicar migrações para E2E Etapa 15' },
    );

    await runCommand('pnpm', ['--filter', '@orbyze/api', 'exec', 'tsx', 'prisma/seed.ts'], {
      env: sharedEnv,
      label: 'Seed de demonstração para E2E Etapa 15',
    });

    await runCommand(
      'pnpm',
      [
        '--filter',
        '@orbyze/api',
        'exec',
        'tsx',
        'src/modules/editorial/cli/editorial-cli.ts',
        'search-rebuild',
      ],
      { env: sharedEnv, label: 'Reconstruir índice de busca para E2E Etapa 15' },
    );

    apiProc = spawnManaged('node', ['apps/api/dist/main.js'], {
      name: 'api',
      env: sharedEnv,
    });
    await waitForHttp('http://127.0.0.1:3211/health/live', 30000);

    webProc = spawnManaged(
      'pnpm',
      [
        '--filter',
        '@orbyze/web',
        'exec',
        'next',
        'dev',
        '--hostname',
        '127.0.0.1',
        '--port',
        '3265',
      ],
      { name: 'web', env: { ...sharedEnv, NODE_ENV: 'development' } },
    );
    await waitForHttp('http://127.0.0.1:3265/', 90000);

    await runCommand(
      'pnpm',
      [
        '--filter',
        '@orbyze/web',
        'exec',
        'playwright',
        'test',
        '--config=playwright.search.config.ts',
      ],
      { env: sharedEnv, label: 'Playwright E2E Etapa 15 (Home + Buscar + T2)' },
    );
  } finally {
    await stopProcess(webProc);
    await stopProcess(apiProc);
    await cleanupTestResources({ databaseUrl: testDbUrl, redisUrl, redisPrefix });
  }
}

main().catch((err) => {
  console.error('[e2e:search-home] FALHA:', err.message);
  process.exit(1);
});
