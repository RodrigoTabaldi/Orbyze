import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { Client } from 'pg';
import { chromium } from 'playwright';
import { getMergedLocalEnv } from './lib/env-loader.mjs';
import { REPO_ROOT, resolveSpawnTarget, runCommand } from './lib/exec.mjs';
import { cleanupTestResources } from './test-cleanup.mjs';

const DEFAULT_ADMIN_DB = 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev';
const DEFAULT_REDIS = 'redis://127.0.0.1:6379/0';
const MAILPIT_API = 'http://127.0.0.1:8025/api/v1';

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

async function waitForMailpitMessage(recipientEmail, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const listRes = await fetch(`${MAILPIT_API}/messages`, { cache: 'no-store' });
    if (listRes.ok) {
      const data = await listRes.json();
      const messages = Array.isArray(data.messages) ? data.messages : [];
      const found = messages.find((msg) =>
        Array.isArray(msg.To)
          ? msg.To.some((to) => String(to.Address).toLowerCase() === recipientEmail.toLowerCase())
          : false,
      );
      if (found?.ID) {
        const detailRes = await fetch(`${MAILPIT_API}/message/${found.ID}`, { cache: 'no-store' });
        if (detailRes.ok) {
          return detailRes.json();
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Nenhuma mensagem encontrada no Mailpit para ${recipientEmail}`);
}

function extractVerifyLink(messageDetail) {
  const text = `${messageDetail.Text ?? ''}\n${messageDetail.HTML ?? ''}`;
  const match = text.match(/https?:\/\/[^\s"'<>]+\/conta\/verificar-email\?token=[^\s"'<>]+/);
  if (!match) {
    throw new Error('Link de verificação não encontrado no corpo do e-mail capturado no Mailpit.');
  }
  return match[0].replaceAll('&amp;', '&');
}

function spawnManaged(command, args, options) {
  const { bin, binArgs } = resolveSpawnTarget(command, args);
  const child = spawn(bin, binArgs, {
    cwd: options.cwd ?? REPO_ROOT,
    env: options.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout?.on('data', (chunk) => {
    if (process.env.ORBYZE_E2E_VERBOSE === 'true') {
      process.stdout.write(`[${options.name}] ${chunk}`);
    }
  });
  child.stderr?.on('data', (chunk) => {
    if (process.env.ORBYZE_E2E_VERBOSE === 'true') {
      process.stderr.write(`[${options.name}:err] ${chunk}`);
    }
  });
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
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode === null) {
        child.kill('SIGKILL');
      }
      resolve();
    }, 4000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function main() {
  const env = getMergedLocalEnv();
  const adminUrl = env.DATABASE_URL?.trim() || DEFAULT_ADMIN_DB;
  const redisUrl = env.REDIS_URL?.trim() || DEFAULT_REDIS;
  const runSuffix = `e2e_${Date.now()}`;
  const ephemeralDbName = `orbyze_test_${runSuffix}`;
  const ephemeralDbUrl = replaceDatabaseName(adminUrl, ephemeralDbName);
  const ephemeralRedisPrefix = `orbyze:test:${runSuffix}`;

  const apiPort = 3101;
  const webPort = 3100;
  const apiUrl = `http://127.0.0.1:${apiPort}`;
  const webUrl = `http://127.0.0.1:${webPort}`;

  // Confirma Mailpit acessível antes de iniciar
  await waitForHttp(`${MAILPIT_API}/messages`, 5000);

  const pgClient = new Client({ connectionString: adminUrl, connectionTimeoutMillis: 3000 });
  await pgClient.connect();
  try {
    await pgClient.query(`CREATE DATABASE "${ephemeralDbName}"`);
  } finally {
    await pgClient.end().catch(() => {});
  }

  const runtimeEnv = {
    ...process.env,
    NODE_ENV: 'development',
    ORBYZE_LOAD_ENV_FILE: 'false',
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
    AUTH_SECRET: 'e2e_test_secret_with_more_than_thirty_two_characters_98765',
    AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS: '1',
    AUTH_RATE_LIMIT_ENABLED: 'true',
    AUTH_RATE_LIMIT_WINDOW_SECONDS: '60',
    AUTH_RATE_LIMIT_MAX: '50',
    AUTH_GOOGLE_ENABLED: 'false',
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: '1025',
  };

  let apiProc = null;
  let webProc = null;
  let browser = null;

  try {
    await runCommand('pnpm', ['run', 'db:migrate:deploy'], {
      env: runtimeEnv,
      label: 'E2E (1/3): aplicar migrações no banco efêmero',
    });

    // Inicia API compilada e Next.js de produção (já compilados por pnpm build)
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
        'start',
        '--hostname',
        '127.0.0.1',
        '--port',
        String(webPort),
      ],
      {
        name: 'web',
        env: { ...runtimeEnv, NODE_ENV: 'production' },
      },
    );
    await waitForHttp(`${webUrl}/entrar`, 25000);

    browser = await chromium.launch({ headless: true });

    // =========================================================================
    // T1 — Capturar e-mail no Mailpit, abrir link uma vez e confirmar;
    // na segunda abertura esperar tela de link inválido ou já utilizado, sem criar conta nova.
    // =========================================================================
    const ctxT1 = await browser.newContext();
    await ctxT1.addCookies([
      {
        name: 'orbyze_visitor_id',
        value: 'vis_e2e_preservado',
        domain: '127.0.0.1',
        path: '/',
      },
    ]);
    const pageT1 = await ctxT1.newPage();

    // Confirma que Google está oculto na tela de entrada
    await pageT1.goto(`${webUrl}/entrar`, { waitUntil: 'networkidle' });
    const googleButtons = await pageT1.getByText('Continuar com Google').count();
    assert.equal(
      googleButtons,
      0,
      'Botão Google deve permanecer oculto quando AUTH_GOOGLE_ENABLED=false',
    );

    const t1Email = `playwright_t1_${Date.now()}@exemplo.orbyze.invalid`;
    await pageT1.goto(`${webUrl}/cadastro`, { waitUntil: 'networkidle' });
    await pageT1.getByLabel('Nome de exibição').fill('Clara Leitora T1');
    await pageT1.getByLabel('E-mail').fill(t1Email);
    await pageT1.getByLabel('Senha (mínimo de 8 caracteres)').fill('SenhaPlaywright!2026');
    await pageT1.getByLabel('Confirmar senha').fill('SenhaPlaywright!2026');
    await pageT1.getByRole('button', { name: 'Criar conta gratuita' }).click();

    // Confirma exibição de e-mail mascarado e botão de reenvio
    await pageT1.getByText(/CADASTRO CRIADO/i).waitFor({ timeout: 10000 });
    await pageT1.getByText(/p\*\*\*.*@exemplo\.orbyze\.invalid/i).waitFor({ timeout: 5000 });

    // Captura e-mail real no Mailpit
    const mailMessage = await waitForMailpitMessage(t1Email);
    const verifyUrl = extractVerifyLink(mailMessage);

    // 1ª abertura do link -> confirmação com sucesso
    await pageT1.goto(verifyUrl, { waitUntil: 'domcontentloaded' });
    await pageT1.getByRole('heading', { name: /E-mail confirmado com sucesso/i }).waitFor({
      timeout: 15000,
    });

    // 2ª abertura do MESMO link -> tela de link inválido ou já utilizado
    const pageT1Second = await ctxT1.newPage();
    await pageT1Second.goto(verifyUrl, { waitUntil: 'domcontentloaded' });
    await pageT1Second.getByRole('heading', { name: /Link inválido ou já utilizado/i }).waitFor({
      timeout: 15000,
    });

    // Confirma no PostgreSQL que existe exatamente 1 conta com esse e-mail
    const checkClient = new Client({ connectionString: ephemeralDbUrl });
    await checkClient.connect();
    try {
      const countRes = await checkClient.query(
        'SELECT COUNT(*)::int AS total FROM users WHERE email = $1',
        [t1Email],
      );
      assert.equal(countRes.rows[0].total, 1, 'Segunda abertura do link não pode criar conta nova');
    } finally {
      await checkClient.end();
    }

    // Confirma preservação do cookie visitante após cadastro/verificação
    const cookiesAfterT1 = await ctxT1.cookies();
    const visitorCookie = cookiesAfterT1.find((c) => c.name === 'orbyze_visitor_id');
    assert.equal(
      visitorCookie?.value,
      'vis_e2e_preservado',
      'Cookie visitante deve permanecer preservado',
    );
    await ctxT1.close();

    // =========================================================================
    // T2 — Dois contextos Playwright simultâneos (Conta A e Conta B).
    // Troca nome da Conta A e recarrega Conta B: nome, permissões e cookies de B inalterados.
    // =========================================================================
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    const emailA = `playwright_a_${Date.now()}@exemplo.orbyze.invalid`;
    const emailB = `playwright_b_${Date.now()}@exemplo.orbyze.invalid`;

    // Cadastra A no contexto A
    await pageA.goto(`${webUrl}/cadastro`, { waitUntil: 'networkidle' });
    await pageA.getByLabel('Nome de exibição').fill('Conta A Original');
    await pageA.getByLabel('E-mail').fill(emailA);
    await pageA.getByLabel('Senha (mínimo de 8 caracteres)').fill('SenhaContaA!2026');
    await pageA.getByLabel('Confirmar senha').fill('SenhaContaA!2026');
    await pageA.getByRole('button', { name: 'Criar conta gratuita' }).click();
    await pageA.getByText(/CADASTRO CRIADO/i).waitFor({ timeout: 10000 });
    await pageA.goto(`${webUrl}/conta`, { waitUntil: 'networkidle' });

    // Cadastra B no contexto B
    await pageB.goto(`${webUrl}/cadastro`, { waitUntil: 'networkidle' });
    await pageB.getByLabel('Nome de exibição').fill('Conta B Original');
    await pageB.getByLabel('E-mail').fill(emailB);
    await pageB.getByLabel('Senha (mínimo de 8 caracteres)').fill('SenhaContaB!2026');
    await pageB.getByLabel('Confirmar senha').fill('SenhaContaB!2026');
    await pageB.getByRole('button', { name: 'Criar conta gratuita' }).click();
    await pageB.getByText(/CADASTRO CRIADO/i).waitFor({ timeout: 10000 });
    await pageB.goto(`${webUrl}/conta`, { waitUntil: 'networkidle' });

    const cookiesBBefore = (await ctxB.cookies()).map((c) => `${c.name}=${c.value}`).sort();
    const rolesBBefore = await pageB.getByTestId('account-roles').innerText();

    // Troca displayName da Conta A
    const nameInputA = pageA.getByLabel('Alterar nome de exibição');
    await nameInputA.fill('Conta A Renomeada');
    await pageA.getByRole('button', { name: 'Salvar nome' }).click();
    await pageA.getByText('Nome de exibição atualizado com sucesso.').waitFor({ timeout: 10000 });

    // Recarrega Conta B e confirma isolamento total
    await pageB.reload({ waitUntil: 'networkidle' });
    const nameBAfter = await pageB.getByTestId('account-display-name').innerText();
    const rolesBAfter = await pageB.getByTestId('account-roles').innerText();
    const cookiesBAfter = (await ctxB.cookies()).map((c) => `${c.name}=${c.value}`).sort();

    assert.equal(nameBAfter.trim(), 'Conta B Original', 'Nome de B não pode mudar ao editar A');
    assert.equal(
      rolesBAfter.trim(),
      rolesBBefore.trim(),
      'Permissões de B devem permanecer inalteradas',
    );
    assert.deepEqual(cookiesBAfter, cookiesBBefore, 'Cookies de B devem permanecer inalterados');

    // T3 (via contexto A no navegador): tenta injetar roles no PATCH /api/v1/me
    const escalationRes = await pageA.evaluate(async () => {
      const res = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          displayName: 'Conta A Tentativa Roles',
          roles: ['admin', 'editor'],
          role: 'ADMIN',
        }),
      });
      return { status: res.status, body: await res.json() };
    });
    assert.equal(escalationRes.status, 200);
    assert.deepEqual(
      escalationRes.body.roles,
      ['member'],
      'Tentativa de alterar roles via formulário de nome não deve mudar privilégios',
    );

    await ctxA.close();
    await ctxB.close();

    console.log(
      JSON.stringify({
        status: 'ok',
        e2e: {
          T1_mailpit_single_use_verification: 'passed',
          T1_visitor_cookie_preserved: 'passed',
          T1_google_hidden_when_disabled: 'passed',
          T2_two_playwright_contexts_isolation: 'passed',
          T3_browser_privilege_escalation_blocked: 'passed',
        },
      }),
    );
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    await stopProcess(webProc);
    await stopProcess(apiProc);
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
  console.error(`[e2e:auth] FALHA (${path.basename(import.meta.filename)}):`, error);
  process.exit(1);
});
