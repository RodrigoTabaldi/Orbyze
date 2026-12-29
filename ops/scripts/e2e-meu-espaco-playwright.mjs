import crypto from 'node:crypto';
import pg from 'pg';
import { chromium } from 'playwright';
import { getMergedLocalEnv } from './lib/env-loader.mjs';
import { runCommand, spawnManaged, stopProcess } from './lib/exec.mjs';
import { cleanupTestResources } from './test-cleanup.mjs';

const API_PORT = 3301;
const WEB_PORT = 3300;
const API_URL = `http://127.0.0.1:${API_PORT}`;
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;
const localEnv = getMergedLocalEnv();
const ADMIN_DATABASE_URL =
  localEnv.DATABASE_URL?.trim() ||
  'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev';
const REDIS_URL = localEnv.REDIS_URL?.trim() || 'redis://127.0.0.1:6379/0';
const suffix = `e2e_meu_espaco_${Date.now()}`;
const dbName = `orbyze_test_${suffix}`;
const dbUrl = new URL(ADMIN_DATABASE_URL);
dbUrl.pathname = `/${dbName}`;
const DATABASE_URL = dbUrl.toString();
const redisPrefix = `orbyze:test:${suffix}`;
const AUTH_SECRET = process.env.AUTH_SECRET?.trim() || 'meu-espaco-e2e-secret-key-1234567890';

async function waitForHttp(url, timeoutMs = 45_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 750));
  }
  throw new Error(`Timeout aguardando ${url}`);
}

function spawnServer(command, args, env, label) {
  return spawnManaged(command, args, {
    env: { ...process.env, ...env },
    onStdout: (d) => {
      if (process.env.E2E_VERBOSE) process.stdout.write(`[${label}] ${d}`);
    },
    onStderr: (d) => {
      const text = String(d);
      if (process.env.E2E_VERBOSE || text.includes('Error') || text.includes('error')) {
        process.stderr.write(`[${label}] ${text}`);
      }
    },
  });
}

async function markUserVerified(email) {
  const db = new pg.Client({ connectionString: DATABASE_URL });
  await db.connect();
  try {
    await db.query('UPDATE users SET email_verified = true WHERE email = $1', [email]);
  } finally {
    await db.end();
  }
}

async function createVerifiedUser(emailPrefix) {
  const email = `${emailPrefix}-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const password = 'Orbyze!E2EPassword2026';
  const res = await fetch(`${API_URL}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: WEB_URL },
    body: JSON.stringify({ email, password, name: emailPrefix }),
  });
  if (!res.ok) {
    throw new Error(`Falha ao criar usuário ${email}: ${res.status} ${await res.text()}`);
  }
  await markUserVerified(email);
  return { email, password };
}

async function loginInPage(page, email, password, returnUrl = '/meu-espaco') {
  await page.goto(`${WEB_URL}/entrar?returnTo=${encodeURIComponent(returnUrl)}`, {
    waitUntil: 'domcontentloaded',
  });
  const submitBtn = page.locator('button[type="submit"]');
  await submitBtn.waitFor({ state: 'visible', timeout: 15_000 });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.waitForTimeout(300);
  const [loginResponse] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth/sign-in/email'), {
      timeout: 15_000,
    }),
    submitBtn.click(),
  ]).catch(async (error) => {
    const alerts = await page
      .locator('[role="alert"]')
      .allTextContents()
      .catch(() => []);
    throw new Error(
      `Falha ao aguardar login em ${page.url()}; alertas: ${alerts.join(' | ')}; ${error.message}`,
    );
  });
  if (!loginResponse.ok())
    throw new Error(`Login falhou: HTTP ${loginResponse.status()} ${await loginResponse.text()}`);
  await page.goto(`${WEB_URL}${returnUrl}`, { waitUntil: 'domcontentloaded' });
}

async function main() {
  const admin = new pg.Client({ connectionString: ADMIN_DATABASE_URL });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${dbName}"`);
  } finally {
    await admin.end();
  }
  const sharedEnv = {
    ...process.env,
    NODE_ENV: 'development',
    ORBYZE_LOAD_ENV_FILE: 'false',
    DATABASE_URL,
    DATABASE_MIGRATION_URL: DATABASE_URL,
    REDIS_URL,
    REDIS_KEY_PREFIX: redisPrefix,
    NEXT_DIST_DIR: '.next-e2e-meu-espaco',
    AUTH_SECRET,
    API_HOST: '127.0.0.1',
    API_PORT: String(API_PORT),
    WEB_PORT: String(WEB_PORT),
    APP_PUBLIC_URL: WEB_URL,
    API_PUBLIC_URL: API_URL,
    API_INTERNAL_URL: API_URL,
    AUTH_BASE_URL: API_URL,
    AUTH_TRUSTED_ORIGINS: `${WEB_URL},${API_URL}`,
    NEXT_PUBLIC_APP_URL: WEB_URL,
    NEXT_PUBLIC_API_URL: API_URL,
    VISITOR_RETENTION_DAYS: '30',
  };

  console.log('[e2e:meu-espaco] Iniciando API e Web isolados...');
  let apiProc;
  let webProc;
  let browser;
  try {
    await runCommand('pnpm', ['run', 'db:migrate:deploy'], { env: sharedEnv });
    await runCommand('pnpm', ['run', 'db:seed'], { env: sharedEnv });
    apiProc = spawnServer(
      'pnpm',
      ['--filter', '@orbyze/api', 'exec', 'tsx', 'src/main.ts'],
      sharedEnv,
      'API',
    );
    webProc = spawnServer(
      'pnpm',
      ['--filter', '@orbyze/web', 'exec', 'next', 'dev', '-H', '127.0.0.1', '-p', String(WEB_PORT)],
      sharedEnv,
      'WEB',
    );

    await waitForHttp(`${API_URL}/health/live`, 60_000);
    await waitForHttp(`${WEB_URL}/`, 60_000);

    const userA = await createVerifiedUser('e2e-user-a');
    const userB = await createVerifiedUser('e2e-user-b');

    browser = await chromium.launch({ headless: true });

    // 1. Navegador 1: visitante pratica exercício em /labs/trabalho-prazo-inventado-ata
    const context1 = await browser.newContext();
    const page1 = await context1.newPage();

    await page1.goto(`${WEB_URL}/labs/trabalho-prazo-inventado-ata`, {
      waitUntil: 'domcontentloaded',
    });
    await page1
      .locator('label:has(input[type="radio"])')
      .first()
      .waitFor({ state: 'visible', timeout: 20_000 });
    await page1.locator('label:has(input[type="radio"])').first().click();
    await page1.getByRole('button', { name: 'Conferir resposta' }).click();
    await page1.getByTestId('labs-attempt-feedback').waitFor({ timeout: 15_000 });

    // 2. Faz login na conta A e vai para /meu-espaco
    await loginInPage(page1, userA.email, userA.password, '/meu-espaco');
    console.log('[e2e:meu-espaco] Após login userA URL:', page1.url());
    await page1.waitForSelector('[data-testid="visitor-import-preview"]', { timeout: 15_000 });

    // 3. Clica em "Agora não" e confirma que dados continuam separados
    await page1.click('[data-testid="defer-import-btn"]');
    await page1.waitForSelector('[data-testid="import-feedback"]', { timeout: 10_000 });
    const continueTextAfterDefer = await page1
      .locator('[data-testid="section-continuar"]')
      .innerText();
    if (continueTextAfterDefer.includes('Trabalho')) {
      throw new Error('Dados do visitante vazaram para a conta após clicar em "Agora não"!');
    }

    // 4. Recarrega /meu-espaco: prévia continua disponível -> clica "Importar progresso"
    await page1.reload({ waitUntil: 'domcontentloaded' });
    await page1.waitForSelector('[data-testid="confirm-import-btn"]', { timeout: 15_000 });
    await page1.waitForTimeout(400);
    await Promise.all([
      page1.waitForResponse((res) => res.url().includes('/api/v1/me/imports') && res.ok(), {
        timeout: 15_000,
      }),
      page1.click('[data-testid="confirm-import-btn"]'),
    ]);
    await page1.waitForSelector('[data-testid="import-feedback"]', { timeout: 15_000 });
    console.log(
      '[e2e:meu-espaco] Import feedback:',
      await page1.locator('[data-testid="import-feedback"]').innerText(),
    );
    await page1.waitForSelector(
      '[data-testid="section-continuar"] [data-testid="guide-card-trabalho"]',
      {
        timeout: 15_000,
      },
    );

    // 5. Favorita o guia trabalho
    const dashboardResponsePromise = page1.waitForResponse(
      (res) => res.url().includes('/api/v1/me/space') && res.request().method() === 'GET',
      { timeout: 15_000 },
    );
    const [favoriteResponse] = await Promise.all([
      page1.waitForResponse(
        (res) =>
          res.url().includes('/api/v1/me/favorites/guides/trabalho') &&
          res.request().method() === 'PUT',
        { timeout: 15_000 },
      ),
      page1.click('[data-testid="section-continuar"] [data-testid="favorite-guide-trabalho"]'),
    ]);
    if (!favoriteResponse.ok()) {
      throw new Error(`Falha ao favoritar guia: HTTP ${favoriteResponse.status()}`);
    }
    const dashboardResponse = await dashboardResponsePromise;
    const dashboardBody = await dashboardResponse.json();
    if (
      !dashboardResponse.ok() ||
      !dashboardBody.favoriteGuides?.some((g) => g.guideSlug === 'trabalho')
    ) {
      throw new Error('O painel não refletiu o guia favoritado imediatamente.');
    }
    await page1.waitForSelector(
      '[data-testid="section-favoritos"] [data-testid="guide-card-trabalho"]',
      {
        timeout: 15_000,
      },
    );

    // 6. Navegador 2 (dispositivo B): login com userA e valida retomada + home
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await loginInPage(page2, userA.email, userA.password, '/meu-espaco');
    await page2.waitForSelector(
      '[data-testid="section-continuar"] [data-testid="guide-card-trabalho"]',
      {
        timeout: 15_000,
      },
    );
    await page2.waitForSelector(
      '[data-testid="section-favoritos"] [data-testid="guide-card-trabalho"]',
      {
        timeout: 15_000,
      },
    );

    await page2.goto(`${WEB_URL}/`, { waitUntil: 'domcontentloaded' });
    await page2.getByText(/Você parou no guia/i).waitFor({ timeout: 15_000 });

    // 7. Logout e login com userB no Navegador 2 -> zero vazamento
    await page2.goto(`${WEB_URL}/conta`, { waitUntil: 'domcontentloaded' });
    await Promise.all([
      page2.waitForResponse((res) => res.url().includes('/api/auth/sign-out') && res.ok(), {
        timeout: 15_000,
      }),
      page2.click('button:has-text("Sair da conta")'),
    ]);
    await page2.waitForURL('**/entrar', { timeout: 15_000 });

    await loginInPage(page2, userB.email, userB.password, '/meu-espaco');
    const userBContinue = await page2.locator('[data-testid="section-continuar"]').innerText();
    const userBFav = await page2.locator('[data-testid="section-favoritos"]').innerText();
    if (userBContinue.includes('Trabalho') || userBFav.includes('Trabalho')) {
      throw new Error('Vazamento de progresso/favorito da conta A para a conta B após logout!');
    }

    console.log('[e2e:meu-espaco] SUCESSO: Todos os fluxos de 2 navegadores passaram!');
    await context1.close();
    await context2.close();
  } finally {
    if (browser) await browser.close();
    await stopProcess(apiProc);
    await stopProcess(webProc);
    await cleanupTestResources({
      adminDatabaseUrl: ADMIN_DATABASE_URL,
      targetDbName: dbName,
      redisUrl: REDIS_URL,
      redisPrefix,
      nodeEnv: 'test',
    });
  }
}

main().catch((err) => {
  console.error('[e2e:meu-espaco] FALHA:', err);
  process.exit(1);
});
