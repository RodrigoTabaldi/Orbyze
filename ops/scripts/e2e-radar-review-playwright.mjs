import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { Client } from 'pg';
import { chromium } from 'playwright';
import { REPO_ROOT, spawnManaged as spawnBaseManaged, stopProcess } from './lib/exec.mjs';

const API_PORT = 3112;
const WEB_PORT = 3111;
const DB_NAME = `orbyze_e2e_radar_review_${Date.now()}`;
const ADMIN_DB_URL = 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/postgres';
const TEST_DB_URL = `postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/${DB_NAME}`;
const RD_URL = 'redis://127.0.0.1:6379/0';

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

async function main() {
  const adminPg = new Client({ connectionString: ADMIN_DB_URL });
  await adminPg.connect();
  await adminPg.query(`CREATE DATABASE "${DB_NAME}"`);
  await adminPg.end();

  const sharedEnv = {
    ...process.env,
    NODE_ENV: 'development',
    DATABASE_URL: TEST_DB_URL,
    DATABASE_READ_URL: TEST_DB_URL,
    REDIS_URL: RD_URL,
    REDIS_KEY_PREFIX: `orbyze:e2e:radar_review:${Date.now()}`,
    API_PORT: String(API_PORT),
    API_INTERNAL_URL: `http://127.0.0.1:${API_PORT}`,
    API_PUBLIC_URL: `http://127.0.0.1:${API_PORT}`,
    APP_PUBLIC_URL: `http://127.0.0.1:${WEB_PORT}`,
    WEB_BASE_URL: `http://127.0.0.1:${WEB_PORT}`,
    AUTH_SECRET: 'e2e-radar-review-secret-1234567890-abcdef',
    AUTH_TRUSTED_ORIGINS: `http://127.0.0.1:${WEB_PORT}`,
    PORT: String(WEB_PORT),
  };

  let apiProc;
  let webProc;
  let browser;
  const pg = new Client({ connectionString: TEST_DB_URL });

  try {
    const migrate = spawnBaseManaged(
      'pnpm',
      ['--filter', '@orbyze/api', 'exec', 'prisma', 'migrate', 'deploy'],
      {
        cwd: REPO_ROOT,
        env: sharedEnv,
        name: 'migrate',
      },
    );
    const migrateCode = await new Promise((resolve) => migrate.on('exit', resolve));
    assert.equal(migrateCode, 0, 'Falha ao aplicar migrações Prisma no banco E2E.');

    await pg.connect();

    apiProc = spawnBaseManaged('node', ['plataforma/apps/api/dist/main.js'], {
      cwd: REPO_ROOT,
      env: sharedEnv,
      name: 'api',
    });
    await waitForHttp(`http://127.0.0.1:${API_PORT}/health/live`);

    webProc = spawnBaseManaged(
      'pnpm',
      [
        '--filter',
        '@orbyze/web',
        'exec',
        'next',
        'start',
        '-H',
        '127.0.0.1',
        '-p',
        String(WEB_PORT),
      ],
      { cwd: REPO_ROOT, env: sharedEnv, name: 'web' },
    );
    await waitForHttp(`http://127.0.0.1:${WEB_PORT}/radar`);

    const suffix = crypto.randomUUID().slice(0, 8);
    const editorEmail = `e2e-radar-editor-${suffix}@orbyze.invalid`;
    const password = `OrbyzeE2E!${suffix}`;

    const signUpRes = await fetch(`http://127.0.0.1:${API_PORT}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: `http://127.0.0.1:${WEB_PORT}`,
      },
      body: JSON.stringify({ email: editorEmail, password, name: 'Editora E2E' }),
    });
    assert.equal(signUpRes.status, 200, 'Falha ao criar conta editora E2E.');
    const signUpData = await signUpRes.json();
    const userId = signUpData.user.id;

    await pg.query('UPDATE "users" SET email_verified = true, role = \'EDITOR\' WHERE id = $1', [
      userId,
    ]);
    await pg.query(
      'INSERT INTO "user_roles" ("user_id", "role") VALUES ($1, \'MEMBER\'), ($1, \'EDITOR\') ON CONFLICT DO NOTHING',
      [userId],
    );

    const topicId = `top_e2e_${suffix}`;
    await pg.query(
      'INSERT INTO "topics" ("id", "slug", "name", "description", "updated_at") VALUES ($1, $2, $3, $4, NOW()) ON CONFLICT ("slug") DO NOTHING',
      [topicId, 'radar-ia', 'Radar IA', 'Notícias sobre IA'],
    );

    const sourceId = `rsrc_e2e_${suffix}`;
    const runId = `rrun_e2e_${suffix}`;
    const itemId = `rci_e2e_${suffix}`;
    const slug = `noticia-e2e-radar-${suffix}`;

    await pg.query(
      `INSERT INTO "radar_sources" (
        "id", "slug", "name", "organization", "category", "language", "source_type", "independence",
        "status", "is_demo", "allow_collect", "allow_store", "allow_send_to_ai", "allow_summarize",
        "allow_translate", "allow_excerpt_display", "allow_image_use", "updated_at"
      ) VALUES ($1, $2, $3, $4, 'SCIENTIFIC_INSTITUTION', 'pt-BR', 'SCIENTIFIC_PUBLICATION', 'ACADEMIC',
        'APPROVED', false, 'ALLOWED', 'ALLOWED', 'ALLOWED', 'ALLOWED', 'ALLOWED', 'ALLOWED', 'DENIED', NOW())`,
      [sourceId, `fonte-e2e-${suffix}`, 'Instituto E2E', 'Org E2E'],
    );

    await pg.query(
      `INSERT INTO "radar_collection_runs" ("id", "source_id", "endpoint_url", "trigger", "status")
       VALUES ($1, $2, 'https://exemplo.org/feed.xml', 'MANUAL', 'SUCCEEDED')`,
      [runId, sourceId],
    );

    await pg.query(
      `INSERT INTO "radar_collected_items" (
        "id", "source_id", "first_run_id", "last_run_id", "external_id", "canonical_url",
        "identity_hash", "title", "status", "is_published", "updated_at"
      ) VALUES ($1, $2, $3, $3, $4, $5, $6, $7, 'READY_FOR_TRIAGE', false, NOW())`,
      [
        itemId,
        sourceId,
        runId,
        `ext-e2e-${suffix}`,
        `https://exemplo.org/e2e-${suffix}`,
        crypto.createHash('sha256').update(`ext-e2e-${suffix}`).digest('hex'),
        `Pauta E2E verificável ${suffix}`,
      ],
    );

    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. Login no navegador
    await page.goto(
      `http://127.0.0.1:${WEB_PORT}/entrar?returnTo=${encodeURIComponent('/admin/radar')}`,
      {
        waitUntil: 'networkidle',
      },
    );
    await page.getByLabel('E-mail').fill(editorEmail);
    await page.getByLabel('Senha').fill(password);
    await page.getByRole('button', { name: /Entrar/i }).click();
    await page.waitForURL((u) => u.pathname.startsWith('/admin/radar'), { timeout: 15000 });

    // 2. Pauta aparece na fila, mas ainda não é pública
    await page.getByRole('link', { name: `Pauta E2E verificável ${suffix}` }).click();
    await page.waitForURL((u) => u.pathname.includes(`/admin/radar/${itemId}`), { timeout: 15000 });

    const prePublishCheck = await fetch(`http://127.0.0.1:${API_PORT}/api/v1/articles/${slug}`);
    assert.equal(prePublishCheck.status, 404, 'Rascunho não aprovado não pode ser público na API.');

    // 3. Preencher campos editoriais, confirmar revisão humana e publicar
    await page.locator('#pitch-title').fill(`Notícia E2E Publicada ${suffix}`);
    await page.locator('#pitch-slug').fill(slug);
    await page.locator('#pitch-topic').fill('radar-ia');
    await page.locator('#pitch-summary').fill('Síntese verificada no teste E2E com navegador.');
    await page
      .locator('#pitch-body')
      .fill('Contexto completo da notícia publicada após revisão humana obrigatória no painel.');
    await page
      .getByLabel(/Confirmo revisão humana, verificação de fontes e direitos antes de publicar/i)
      .check();

    await page.getByRole('button', { name: 'Publicar notícia' }).click();
    await page.getByText('Notícia publicada e cache revalidado.').waitFor({ timeout: 15000 });

    // 4. Verificar exibição pública em /radar/[slug]
    await page.goto(`http://127.0.0.1:${WEB_PORT}/radar/${slug}`, { waitUntil: 'networkidle' });
    await page
      .getByRole('heading', { name: `Notícia E2E Publicada ${suffix}` })
      .waitFor({ timeout: 10000 });

    // 5. Voltar para o painel, retirar/arquivar com justificativa e verificar remoção pública
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin/radar/${itemId}`, {
      waitUntil: 'networkidle',
    });
    await page.locator('#pitch-reason').fill('Retirada E2E para validar remoção pública imediata.');
    await page.getByRole('button', { name: 'Retirar / Arquivar' }).click();
    await page
      .getByText('Conteúdo retirado/arquivado com remoção imediata das rotas públicas.')
      .waitFor({ timeout: 15000 });

    const postWithdrawApiCheck = await fetch(
      `http://127.0.0.1:${API_PORT}/api/v1/articles/${slug}`,
    );
    assert.equal(
      postWithdrawApiCheck.status,
      404,
      'Notícia retirada deve deixar de ser pública na API.',
    );

    const freshContext = await browser.newContext();
    const freshPage = await freshContext.newPage();
    const res = await freshPage.goto(`http://127.0.0.1:${WEB_PORT}/radar/${slug}`, {
      waitUntil: 'domcontentloaded',
    });
    const headingCount = await freshPage
      .getByRole('heading', { name: `Notícia E2E Publicada ${suffix}` })
      .count();
    const pageTitle = await freshPage.title();
    await freshContext.close();
    assert.equal(
      headingCount,
      0,
      `Notícia retirada não deve mais aparecer no navegador (HTTP ${res?.status()}, title="${pageTitle}").`,
    );

    console.log(
      '[e2e:radar-review] OK — Fluxo completo de revisão, publicação e retirada validado.',
    );
  } finally {
    await browser?.close().catch(() => {});
    await stopProcess(webProc);
    await stopProcess(apiProc);
    await pg.end().catch(() => {});

    const cleanupPg = new Client({ connectionString: ADMIN_DB_URL });
    await cleanupPg.connect().catch(() => {});
    await cleanupPg
      .query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
        [DB_NAME],
      )
      .catch(() => {});
    await cleanupPg.query(`DROP DATABASE IF EXISTS "${DB_NAME}"`).catch(() => {});
    await cleanupPg.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error('[e2e:radar-review] FALHA:', err);
  process.exit(1);
});
