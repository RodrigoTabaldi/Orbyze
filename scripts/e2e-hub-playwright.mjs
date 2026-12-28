import assert from 'node:assert/strict';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import { chromium } from 'playwright';
import { REPO_ROOT, resolveSpawnTarget } from './lib/exec.mjs';

const API_PORT = 3106;
const WEB_PORT = 3105;
const PG_PORT = 55434;
const RD_PORT = 56381;
const DB_NAME = 'orbyze_e2e_hub_14';

async function waitForHttp(url, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok || res.status === 404) {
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
  child.stderr?.on('data', (chunk) => {
    const text = chunk.toString();
    if (text.includes('Error') || text.includes('error') || text.includes('FAILED')) {
      process.stderr.write(`[${options.name}:err] ${text}`);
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
      killer.on('close', () => resolve());
      killer.on('error', () => resolve());
    });
    return;
  }
  child.kill('SIGTERM');
}

async function createVerifiedAccount({ apiBase, pgClient, email, password, name, role }) {
  const signUp = await fetch(`${apiBase}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: `http://127.0.0.1:${WEB_PORT}`,
    },
    body: JSON.stringify({ email, password, name }),
  });
  assert.equal(signUp.status, 200, `Falha ao cadastrar ${email}: HTTP ${signUp.status}`);
  const payload = await signUp.json();
  const userId = payload.user.id;

  await pgClient.query('UPDATE "users" SET email_verified = true, role = $2 WHERE id = $1', [
    userId,
    role,
  ]);
  await pgClient.query(
    'INSERT INTO "user_roles" ("user_id", "role") VALUES ($1, \'MEMBER\') ON CONFLICT DO NOTHING',
    [userId],
  );
  if (role === 'MODERATOR') {
    await pgClient.query(
      'INSERT INTO "user_roles" ("user_id", "role") VALUES ($1, \'MODERATOR\') ON CONFLICT DO NOTHING',
      [userId],
    );
  }
  return userId;
}

async function signInBrowser(page, returnTo, email, password) {
  await page.goto(`http://127.0.0.1:${WEB_PORT}/entrar?returnTo=${encodeURIComponent(returnTo)}`, {
    waitUntil: 'networkidle',
  });
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: /Entrar/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/entrar'), { timeout: 15000 });
  await page.waitForLoadState('networkidle');
}

async function ensureDockerReady() {
  try {
    execSync('docker info', { stdio: 'ignore', shell: true });
    return;
  } catch {
    execSync('docker desktop start', { stdio: 'ignore', shell: true });
  }
  for (let i = 0; i < 15; i += 1) {
    try {
      execSync('docker info', { stdio: 'ignore', shell: true });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error('Docker daemon não ficou pronto a tempo.');
}

async function main() {
  const pgName = `orbyze-e2e-hub-pg-${Date.now()}`;
  const rdName = `orbyze-e2e-hub-rd-${Date.now()}`;
  const dbUrl = `postgresql://orbyze:orbyze_dev_password@127.0.0.1:${PG_PORT}/${DB_NAME}`;
  const rdUrl = `redis://127.0.0.1:${RD_PORT}/0`;

  const sharedEnv = {
    ...process.env,
    NODE_ENV: 'development',
    ORBYZE_LOAD_ENV_FILE: 'false',
    PORT: String(API_PORT),
    APP_PUBLIC_URL: `http://127.0.0.1:${WEB_PORT}`,
    API_PUBLIC_URL: `http://127.0.0.1:${API_PORT}`,
    API_INTERNAL_URL: `http://127.0.0.1:${API_PORT}`,
    DATABASE_URL: dbUrl,
    DATABASE_MIGRATION_URL: dbUrl,
    REDIS_URL: rdUrl,
    REDIS_KEY_PREFIX: `orbyze:e2e:hub:${Date.now()}`,
    AUTH_SECRET: 'e2e_hub_test_secret_with_more_than_thirty_two_chars',
    AUTH_TRUSTED_ORIGINS: `http://127.0.0.1:${WEB_PORT}`,
    AUTH_GOOGLE_ENABLED: 'false',
    AI_PROVIDER_ENABLED: 'false',
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: '1025',
    MAIL_FROM: 'Orbyze <no-reply@orbyze.local>',
    AI_SERVICE_URL: 'http://127.0.0.1:8000',
  };

  execSync('pnpm.cmd --filter @orbyze/api build', {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env: sharedEnv,
    shell: true,
  });
  execSync('pnpm.cmd --filter @orbyze/web build', {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env: { ...sharedEnv, NODE_ENV: 'production' },
    shell: true,
  });

  await ensureDockerReady();
  execSync(
    `docker run --rm -d --name ${pgName} -e POSTGRES_USER=orbyze -e POSTGRES_PASSWORD=orbyze_dev_password -e POSTGRES_DB=${DB_NAME} -p ${PG_PORT}:5432 pgvector/pgvector:pg17`,
    { stdio: 'inherit', shell: true },
  );
  execSync(`docker run --rm -d --name ${rdName} -p ${RD_PORT}:6379 redis:7.4-alpine`, {
    stdio: 'inherit',
    shell: true,
  });

  let apiProc = null;
  let webProc = null;
  let browser = null;
  let pgClient = null;

  try {
    for (let i = 0; i < 25; i += 1) {
      const c = new Client({ connectionString: dbUrl });
      c.on('error', () => {});
      try {
        await c.connect();
        await c.query('SELECT 1');
        pgClient = c;
        break;
      } catch {
        await c.end().catch(() => {});
        await new Promise((r) => setTimeout(r, 800));
      }
    }
    assert.ok(pgClient, 'PostgreSQL temporário não respondeu a tempo');

    execSync(
      'pnpm.cmd --filter @orbyze/api exec prisma migrate deploy --schema=prisma/schema.prisma',
      { cwd: REPO_ROOT, stdio: 'inherit', env: sharedEnv, shell: true },
    );
    execSync('pnpm.cmd db:seed', { cwd: REPO_ROOT, stdio: 'inherit', env: sharedEnv, shell: true });

    apiProc = spawnManaged('node', ['apps/api/dist/main.js'], {
      name: 'api',
      env: sharedEnv,
    });
    await waitForHttp(`http://127.0.0.1:${API_PORT}/health/live`);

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
        String(WEB_PORT),
      ],
      { name: 'web', env: { ...sharedEnv, NODE_ENV: 'production' } },
    );
    await waitForHttp(`http://127.0.0.1:${WEB_PORT}/hub`, 30000);

    await createVerifiedAccount({
      apiBase: `http://127.0.0.1:${API_PORT}`,
      pgClient,
      email: 'membro1.hub@teste.local',
      password: 'Password123!',
      name: 'Ana Comentadora',
      role: 'MEMBER',
    });
    await createVerifiedAccount({
      apiBase: `http://127.0.0.1:${API_PORT}`,
      pgClient,
      email: 'membro2.hub@teste.local',
      password: 'Password123!',
      name: 'Bruno Debatedor',
      role: 'MEMBER',
    });
    await createVerifiedAccount({
      apiBase: `http://127.0.0.1:${API_PORT}`,
      pgClient,
      email: 'moderador.hub@teste.local',
      password: 'Password123!',
      name: 'Clara Moderadora',
      role: 'MODERATOR',
    });

    browser = await chromium.launch({ headless: true });

    // 1. Visitante abre /hub e navega para /radar/como-conferir-uma-ata-com-ia
    const member1Ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page1 = await member1Ctx.newPage();
    await page1.goto(`http://127.0.0.1:${WEB_PORT}/hub`, { waitUntil: 'networkidle' });
    await page1
      .getByRole('link', { name: /Como conferir uma ata resumida por IA sem inventar prazos/i })
      .first()
      .click();
    await page1.waitForURL('**/radar/como-conferir-uma-ata-com-ia**');

    // Visitante clica em "Entre para comentar", faz login e preserva retorno para o artigo
    await page1.getByRole('link', { name: /Entre para comentar/i }).click();
    await page1.waitForURL('**/entrar**');
    await page1.getByLabel('E-mail').fill('membro1.hub@teste.local');
    await page1.getByLabel('Senha').fill('Password123!');
    await page1.getByRole('button', { name: /Entrar/i }).click();
    await page1.waitForURL('**/radar/como-conferir-uma-ata-com-ia**');

    // Membro 1 publica raiz
    const rootText = 'Onde está o prazo de Bia na ata analisada?';
    await page1.getByLabel(/Comentar como Ana Comentadora/i).fill(rootText);
    await page1.getByRole('button', { name: /Publicar comentário/i }).click();
    await page1.getByText(rootText).waitFor({ state: 'visible' });

    const rootEl = page1.locator('[data-testid="hub-comment-thread"]').first();
    const rootId = await rootEl.getAttribute('id');
    assert.ok(rootId, 'ID do comentário raiz deve existir no DOM');

    // Verifica que o e-mail nunca aparece na interface pública
    const sectionText = await page1.getByTestId('radar-hub-discussion').innerText();
    assert.equal(sectionText.includes('membro1.hub@teste.local'), false);

    // Membro 2 cria 4 respostas e denuncia a raiz (também valida 429 na 6ª postagem no minuto)
    const member2Ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page2 = await member2Ctx.newPage();
    await signInBrowser(
      page2,
      '/radar/como-conferir-uma-ata-com-ia#hub-discussao',
      'membro2.hub@teste.local',
      'Password123!',
    );

    page2.on('response', async (res) => {
      if (res.url().includes('/comments') && res.request().method() === 'POST') {
        console.log(`[e2e:hub] POST ${res.url()} -> HTTP ${res.status()}`);
      }
    });

    for (let i = 1; i <= 4; i += 1) {
      const responderBtn = page2.getByRole('button', { name: 'Responder', exact: true }).first();
      await responderBtn.waitFor({ state: 'visible' });
      await responderBtn.click();
      const replyBox = page2.getByLabel(/Responder a/i);
      await replyBox.waitFor({ state: 'visible' });
      await replyBox.fill(`Resposta prática número ${i} de Bruno.`);
      const [postRes] = await Promise.all([
        page2.waitForResponse(
          (r) => r.url().includes('/comments') && r.request().method() === 'POST',
        ),
        page2.getByRole('button', { name: 'Publicar resposta', exact: true }).click(),
      ]);
      assert.equal(postRes.status(), 201, `Resposta ${i} retornou HTTP ${postRes.status()}`);
      await page2.getByText('Resposta publicada.').waitFor({ state: 'visible' });
    }

    // T1 no navegador: prévia com 3 + botão "Ver todas (4)" revela a 4ª resposta
    await page2.reload({ waitUntil: 'networkidle' });
    const initialRepliesCount = await page2.getByTestId('hub-comment-reply').count();
    assert.equal(initialRepliesCount, 3, 'Deve exibir apenas 3 respostas na prévia inicial');
    try {
      await page2.getByRole('button', { name: /Ver todas \(4\)/i }).click({ timeout: 10000 });
    } catch (err) {
      console.error(
        '[e2e:hub] DOM on Ver todas (4) failure:',
        await page2.getByTestId('radar-hub-discussion').innerText(),
      );
      throw err;
    }
    await page2.getByText('Resposta prática número 4 de Bruno.').waitFor({ state: 'visible' });

    // Denuncia a raiz
    await page2.getByRole('button', { name: 'Denunciar' }).first().click();
    await page2.getByRole('button', { name: 'Confirmar denúncia' }).click();
    await page2
      .getByText(/Denúncia registrada para revisão privada/i)
      .waitFor({ state: 'visible' });

    // T3 (6ª postagem dentro de 1 min por Bruno: já fez 4 respostas -> faz mais 1 válida + 6ª bloqueada com 429)
    await page2
      .getByLabel(/Comentar como Bruno Debatedor/i)
      .fill('Quinto post ainda dentro do limite.');
    const [post5] = await Promise.all([
      page2.waitForResponse(
        (r) => r.url().includes('/comments') && r.request().method() === 'POST',
      ),
      page2.getByRole('button', { name: /Publicar comentário/i }).click(),
    ]);
    assert.equal(post5.status(), 201, `5ª postagem retornou HTTP ${post5.status()}`);
    await page2.getByText('Quinto post ainda dentro do limite.').waitFor({ state: 'visible' });

    await page2
      .getByLabel(/Comentar como Bruno Debatedor/i)
      .fill('Sexto post bloqueado por limite.');
    const [post6] = await Promise.all([
      page2.waitForResponse(
        (r) => r.url().includes('/comments') && r.request().method() === 'POST',
      ),
      page2.getByRole('button', { name: /Publicar comentário/i }).click(),
    ]);
    assert.equal(post6.status(), 429, `6ª postagem esperava HTTP 429, recebeu ${post6.status()}`);
    await page2
      .getByText(/Limite de publicações atingido/i)
      .waitFor({ state: 'visible', timeout: 10000 });

    // Moderadora entra em /admin/moderacao, captura tela e oculta a raiz
    const modCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const pageMod = await modCtx.newPage();
    await signInBrowser(pageMod, '/admin/moderacao', 'moderador.hub@teste.local', 'Password123!');
    await pageMod.waitForURL('**/admin/moderacao');
    await pageMod.getByTestId('moderation-queue-item').first().waitFor({ state: 'visible' });

    const captureDir = path.join(REPO_ROOT, 'docs', 'capturas', 'etapa-14');
    await fs.mkdir(captureDir, { recursive: true });
    await pageMod.screenshot({
      path: path.join(captureDir, 'fila-moderacao.png'),
      fullPage: true,
    });

    await pageMod
      .getByLabel(/Justificativa obrigatória da decisão/i)
      .first()
      .fill('Conteúdo ocultado no teste E2E com justificativa.');
    await pageMod.getByRole('button', { name: 'Ocultar comentário' }).first().click();
    await pageMod
      .getByText(/Decisão "Ocultar comentário" registrada/i)
      .waitFor({ state: 'visible' });

    // T2 no navegador (visitante sem sessão): rota direta + artigo + Hub omitem corpo e autor da raiz e mantêm as respostas
    const visitorCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const visitorPage = await visitorCtx.newPage();
    await visitorPage.goto(
      `http://127.0.0.1:${WEB_PORT}/radar/como-conferir-uma-ata-com-ia?comment=${encodeURIComponent(rootId)}#${encodeURIComponent(rootId)}`,
      { waitUntil: 'networkidle' },
    );
    await visitorPage.getByTestId('hidden-comment-marker').waitFor({ state: 'visible' });
    const publicHtml = await visitorPage.getByTestId('radar-hub-discussion').innerText();
    assert.equal(publicHtml.includes(rootText), false, 'Texto da raiz oculta não deve vazar');
    assert.equal(
      publicHtml.includes('Ana Comentadora'),
      false,
      'Autora da raiz oculta não deve vazar',
    );
    assert.ok(publicHtml.includes('Resposta prática número 1 de Bruno.'));

    await visitorPage.goto(`http://127.0.0.1:${WEB_PORT}/hub`, { waitUntil: 'networkidle' });
    const hubText = await visitorPage.getByTestId('hub-discussions-list').innerText();
    assert.equal(hubText.includes(rootText), false, 'Prévia do Hub não pode exibir texto oculto');

    console.log(
      JSON.stringify({
        status: 'passed',
        screenshot: 'docs/evidencias/capturas/etapa-14/fila-moderacao.png',
        t1_preview_and_load_all: 'passed',
        t2_hide_root_keep_replies_hub_and_direct: 'passed',
        t3_rate_limit_429_and_moderation_queue: 'passed',
      }),
    );

    await member1Ctx.close();
    await member2Ctx.close();
    await modCtx.close();
    await visitorCtx.close();
  } finally {
    await browser?.close().catch(() => {});
    await stopProcess(webProc);
    await stopProcess(apiProc);
    await pgClient?.end().catch(() => {});
    try {
      execSync(`docker rm -f ${pgName} ${rdName}`, { stdio: 'ignore', shell: true });
    } catch {
      // Ignora erro de limpeza
    }
  }
}

main().catch((err) => {
  console.error('[e2e:hub] FALHA:', err);
  process.exit(1);
});
