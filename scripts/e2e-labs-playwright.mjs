import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { Client } from 'pg';
import { chromium } from 'playwright';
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

async function waitForHttp(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        return;
      }
    } catch {
      // Aguarda serviço subir
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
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
  if (options.name === 'web' || options.name === 'api') {
    child.stderr?.on('data', (chunk) => {
      const text = chunk.toString();
      if (text.includes('Error') || text.includes('error') || text.includes('FAILED')) {
        process.stderr.write(`[${options.name}:err] ${text}`);
      }
    });
  }
  return child;
}

async function stopProcess(child) {
  if (!child || child.exitCode !== null) {
    return;
  }
  if (process.platform === 'win32' && child.pid) {
    await new Promise((resolve) => {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      });
      killer.once('exit', () => resolve());
      killer.once('error', () => resolve());
    });
    return;
  }
  child.kill('SIGTERM');
}

async function main() {
  const env = getMergedLocalEnv();
  const redisUrl = env.REDIS_URL?.trim() || DEFAULT_REDIS;
  const runSuffix = `e2e_labs_${Date.now()}`;
  const containerName = `orbyze-labs-pg-${Date.now()}`;
  const pgPort = 5449;
  const ephemeralDbUrl = `postgresql://orbyze:orbyze_dev_password@127.0.0.1:${pgPort}/orbyze_test_${runSuffix}`;
  const ephemeralRedisPrefix = `orbyze:test:${runSuffix}`;

  const apiPort = 3201;
  const webPort = 3200;
  const apiUrl = `http://127.0.0.1:${apiPort}`;
  const webUrl = `http://127.0.0.1:${webPort}`;

  await runCommand('docker', [
    'run',
    '-d',
    '--rm',
    '--name',
    containerName,
    '-e',
    'POSTGRES_USER=orbyze',
    '-e',
    'POSTGRES_PASSWORD=orbyze_dev_password',
    '-e',
    `POSTGRES_DB=orbyze_test_${runSuffix}`,
    '-p',
    `127.0.0.1:${pgPort}:5432`,
    'pgvector/pgvector:pg17',
  ]);

  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    const c = new Client({ connectionString: ephemeralDbUrl, connectionTimeoutMillis: 1500 });
    try {
      await c.connect();
      await c.query('CREATE EXTENSION IF NOT EXISTS vector');
      await c.end();
      break;
    } catch {
      await c.end().catch(() => {});
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  const runtimeEnv = {
    ...process.env,
    NODE_ENV: 'development',
    ORBYZE_LOAD_ENV_FILE: 'false',
    NEXT_DIST_DIR: '.next-e2e-labs',
    DATABASE_URL: ephemeralDbUrl,
    DATABASE_MIGRATION_URL: ephemeralDbUrl,
    REDIS_URL: redisUrl,
    REDIS_KEY_PREFIX: ephemeralRedisPrefix,
    API_HOST: '127.0.0.1',
    API_PORT: String(apiPort),
    WEB_PORT: String(webPort),
    API_INTERNAL_URL: apiUrl,
    NEXT_PUBLIC_APP_URL: webUrl,
    NEXT_PUBLIC_API_URL: apiUrl,
    APP_PUBLIC_URL: webUrl,
    AUTH_BASE_URL: apiUrl,
    AUTH_TRUSTED_ORIGINS: `${webUrl},${apiUrl}`,
    AUTH_SECRET: 'e2e_labs_secret_with_more_than_thirty_two_characters_98765',
  };

  let apiProc = null;
  let webProc = null;
  let browser = null;

  try {
    await runCommand('pnpm', ['run', 'db:migrate:deploy'], {
      env: runtimeEnv,
      label: 'E2E Labs (1/3): aplicar migrações',
    });
    await runCommand('pnpm', ['run', 'db:seed'], {
      env: runtimeEnv,
      label: 'E2E Labs (2/3): carregar 6 exercícios do piloto',
    });

    apiProc = spawnManaged('node', ['apps/api/dist/main.js'], {
      name: 'api',
      env: runtimeEnv,
    });
    await waitForHttp(`${apiUrl}/health/live`, 20000);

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
        String(webPort),
      ],
      {
        name: 'web',
        env: { ...runtimeEnv, NODE_ENV: 'development' },
      },
    );
    await waitForHttp(`${webUrl}/labs`, 45000);

    browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    // 1. Acessa /labs sem login e abre o desafio de Bia e Caio
    await page.goto(`${webUrl}/labs`, { waitUntil: 'domcontentloaded' });
    await page
      .getByRole('heading', { name: /Teste hipóteses na prática/i })
      .waitFor({ timeout: 10000 });
    await page.getByRole('link', { name: /Testar agora/i }).click();
    await page.waitForURL('**/labs/trabalho-prazo-inventado-ata');
    await page.locator('h1').waitFor({ timeout: 15000 });
    const h1Text = await page.locator('h1').innerText();
    if (!h1Text.includes('inventou um prazo')) {
      throw new Error(
        `Página /labs/trabalho-prazo-inventado-ata exibiu h1 inesperado: "${h1Text}"`,
      );
    }

    // 2. Envia alternativa incorreta (opt_sim) e valida justificativa + 50%
    await page.locator('label:has(input[value="opt_sim"])').click();
    await page.getByRole('button', { name: 'Conferir resposta' }).click();

    const feedbackBox = page.getByTestId('labs-attempt-feedback');
    await feedbackBox.waitFor({ timeout: 10000 });
    const feedbackText1 = await feedbackBox.innerText();
    assert.match(feedbackText1, /RESPOSTA INCORRETA/i);
    assert.match(feedbackText1, /Caio/i);
    assert.match(await page.getByTestId('labs-guide-progress').innerText(), /50%/);

    // 3. Clica em "Tentar novamente" e acerta na 2ª tentativa (opt_nao)
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await page.locator('label:has(input[value="opt_nao"])').click();
    await page.getByRole('button', { name: 'Conferir resposta' }).click();

    await feedbackBox.waitFor({ timeout: 10000 });
    const feedbackText2 = await feedbackBox.innerText();
    assert.match(feedbackText2, /RESPOSTA CORRETA/i);
    assert.match(feedbackText2, /TENTATIVA 2/i);

    // 4. Avança para o 2º exercício (trabalho-quem-envia-minuta) e conclui -> 100%
    await page.getByRole('link', { name: /Próximo exercício/i }).click();
    await page.waitForURL('**/labs/trabalho-quem-envia-minuta');

    await page.locator('label:has(input[value="opt_a_definir"])').click();
    await page.getByRole('button', { name: 'Conferir resposta' }).click();
    await feedbackBox.waitFor({ timeout: 10000 });
    assert.match(await page.getByTestId('labs-guide-progress').innerText(), /100%/);

    await ctx.close();

    console.log(
      JSON.stringify({
        status: 'ok',
        e2e_labs: {
          anonymous_practice_flow: 'passed',
          bia_caio_wrong_then_retry_correct: 'passed',
          progress_50_then_100: 'passed',
        },
      }),
    );
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    await stopProcess(webProc);
    await stopProcess(apiProc);
    await runCommand('docker', ['rm', '-f', containerName]).catch(() => {});
  }
}

main().catch((error) => {
  console.error('[e2e:labs] FALHA:', error);
  process.exit(1);
});
