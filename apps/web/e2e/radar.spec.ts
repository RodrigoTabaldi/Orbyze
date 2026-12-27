import { expect, test } from '@playwright/test';

const RADAR_TEST_API_URL = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3056';

test.describe('Etapa 08 — Orbyze Radar e blog (T1, T3, SSR sem JS e invalidação)', () => {
  test.beforeEach(async ({ request }) => {
    const reset = await request.post(`${RADAR_TEST_API_URL}/__test/reset`);
    expect(reset.ok()).toBe(true);
  });

  test('T1: 3 artigos publicados + 1 rascunho exibem 3 títulos únicos contando o destaque, filtro por trabalho funciona e Voltar restaura a seleção anterior', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/radar', { waitUntil: 'networkidle' });

    // 1. Confirma destaque + 2 artigos abaixo = exatamente 3 títulos únicos, sem rascunho
    const featured = page.getByTestId('radar-featured-article');
    await expect(featured).toBeVisible();
    const featuredTitle = (await featured.locator('h2').innerText()).trim();

    const listTitles = await page
      .getByTestId('radar-articles-list')
      .locator('h3')
      .allInnerTexts();

    const allTitles = [featuredTitle, ...listTitles.map((t) => t.trim())];
    expect(allTitles).toHaveLength(3);
    expect(new Set(allTitles).size).toBe(3);
    expect(allTitles.join(' ')).not.toContain('Rascunho demo');

    // 2. Aplica filtro por tema "trabalho"
    await page.getByRole('navigation', { name: 'Filtrar Radar por tema' })
      .getByRole('link', { name: 'Trabalho' })
      .click();
    await page.waitForURL('**/radar?topic=trabalho');

    await expect(page.getByTestId('radar-featured-article')).toContainText(
      'Como conferir uma ata resumida por IA sem inventar prazos',
    );
    await expect(page.getByTestId('radar-articles-list')).toHaveCount(0);

    // 3. Aplica filtro que não retorna resultados (trabalho + notícia)
    await page.getByRole('navigation', { name: 'Filtrar Radar por tipo' })
      .getByRole('link', { name: 'Notícia' })
      .click();
    await page.waitForURL('**/radar?topic=trabalho&type=news');
    await expect(page.getByText('Nenhuma publicação encontrada para este filtro')).toBeVisible();

    // 4. Volta pelo navegador e verifica restauração do filtro anterior (topic=trabalho)
    await page.goBack();
    await page.waitForURL('**/radar?topic=trabalho');
    await expect(page.getByTestId('radar-featured-article')).toContainText(
      'Como conferir uma ata resumida por IA sem inventar prazos',
    );

    // 5. Volta novamente e restaura a listagem completa com 3 artigos
    await page.goBack();
    await page.waitForURL('**/radar');
    await expect(page.getByTestId('radar-articles-list').locator('h3')).toHaveCount(2);
  });

  test('T3: HTML inicial sem JavaScript contém título, resumo, corpo estruturado e fontes; rascunho retorna 404; após arquivar + revalidar sai da listagem', async ({
    browser,
    request,
    baseURL,
  }) => {
    // 1. Contexto com JavaScript DESATIVADO para inspecionar o HTML SSR puro
    const noJsContext = await browser.newContext({
      javaScriptEnabled: false,
    });
    const page = await noJsContext.newPage();

    const response = await page.goto(`${baseURL}/radar/como-conferir-uma-ata-com-ia`);
    expect(response?.status()).toBe(200);

    // Verifica metadados SEO + URL canônica + conteúdo completo no HTML sem JS
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Como conferir uma ata resumida por IA sem inventar prazos',
      }),
    ).toBeVisible();
    await expect(page.getByText(/Resumos automáticos de reuniões economizam tempo/i)).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Contexto' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'O que mudou' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Efeito prático' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Limites concretos' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Teste sugerido' })).toBeVisible();

    // Fontes externas descritivas presentes no HTML inicial
    const nistLink = page
      .getByRole('link', { name: /NIST AI 600-1/i })
      .first();
    await expect(nistLink).toHaveAttribute('href', 'https://doi.org/10.6028/NIST.AI.600-1');

    // URL canônica e âncora do Hub presentes no HTML inicial
    const canonicalHref = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonicalHref).toContain('/radar/como-conferir-uma-ata-com-ia');
    await expect(page.locator('#hub-discussao')).toBeVisible();

    // Data de revisão NÃO aparece quando nula neste artigo
    await expect(page.getByTestId('article-reviewed-at')).toHaveCount(0);

    // No artigo que possui revisão posterior, a data de revisão aparece
    const revRes = await page.goto(`${baseURL}/radar/o-que-muda-com-busca-por-fontes`);
    expect(revRes?.status()).toBe(200);
    await expect(page.getByTestId('article-reviewed-at')).toBeVisible();

    // Rascunho privado em rota pública retorna HTTP 404
    const draftRes = await page.goto(`${baseURL}/radar/rascunho-demo-checklist-modelos-locais`);
    expect(draftRes?.status()).toBe(404);

    // 2. Arquiva o artigo e aciona invalidação sob demanda
    const archiveRes = await request.post(
      `${RADAR_TEST_API_URL}/__test/archive/como-conferir-uma-ata-com-ia`,
    );
    expect(archiveRes.ok()).toBe(true);

    const revalidateRes = await request.post(`${baseURL}/api/revalidate/radar`, {
      data: { slug: 'como-conferir-uma-ata-com-ia' },
    });
    expect(revalidateRes.status()).toBe(200);

    // 3. Confirma retirada imediata da listagem e 404 na URL do artigo arquivado
    await page.goto(`${baseURL}/radar`);
    await expect(page.locator('body')).not.toContainText(
      'Como conferir uma ata resumida por IA sem inventar prazos',
    );
    const archivedDetail = await page.goto(`${baseURL}/radar/como-conferir-uma-ata-com-ia`);
    expect(archivedDetail?.status()).toBe(404);

    await noJsContext.close();
  });
});
