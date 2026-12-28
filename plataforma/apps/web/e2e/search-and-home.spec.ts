import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const CAPTURES_DIR = path.resolve(process.cwd(), '../../../projeto/evidencias/capturas/etapa-15');
mkdirSync(CAPTURES_DIR, { recursive: true });

test.describe('Etapa 15 — Página inicial e busca unificada (E2E)', () => {
  test('Desktop (1280px): Home orientada por tarefas, retomada privada isolada e jornada até o Labs', async ({
    browser,
  }) => {
    const contextA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageA = await contextA.newPage();

    await pageA.goto('/');

    // 1. Cartão de destaque + duração + CTA + 3 leituras do Radar ao lado + 3 caminhos abaixo
    const heroHeading = pageA.getByRole('heading', {
      name: /A IA inventou um prazo\. Você perceberia\?/i,
    });
    await expect(heroHeading).toBeVisible();
    await expect(pageA.getByText('3 MIN')).toBeVisible();

    const ctaLink = pageA.getByRole('link', { name: 'Testar agora' });
    await expect(ctaLink).toBeVisible();
    await expect(ctaLink).toHaveAttribute('href', /\/labs\/trabalho-prazo-inventado-ata/);

    const radarHeading = pageA.getByRole('heading', { name: 'Leituras recentes' });
    await expect(radarHeading).toBeVisible();

    const heroBox = await heroHeading.boundingBox();
    const radarBox = await radarHeading.boundingBox();
    expect(heroBox).not.toBeNull();
    expect(radarBox).not.toBeNull();
    // Em desktop (1280px), Radar fica ao lado (à direita) do cartão principal
    expect(radarBox!.x).toBeGreaterThan(heroBox!.x);

    await expect(pageA.getByRole('link', { name: /Estudar com IA/i })).toBeVisible();
    await expect(pageA.getByRole('link', { name: /Organizar meu trabalho/i })).toBeVisible();
    await expect(pageA.getByRole('link', { name: /Criar uma aplicação/i })).toBeVisible();

    await pageA.screenshot({
      path: path.join(CAPTURES_DIR, 'home-desktop.png'),
      fullPage: true,
    });

    // 2. Navega para o desafio e conclui uma tentativa para gerar retomada pessoal
    let startRequests = 0;
    pageA.on('request', (req) => {
      if (
        req.method() === 'POST' &&
        req.url().includes('/exercises/trabalho-prazo-inventado-ata/start')
      )
        startRequests += 1;
    });
    await ctaLink.click();
    await expect(pageA).toHaveURL(/\/labs\/trabalho-prazo-inventado-ata/);

    const firstOption = pageA.locator('label:has(input[value="opt_sim"])');
    await expect(firstOption).toBeVisible();
    await firstOption.click();
    await pageA.getByRole('button', { name: 'Conferir resposta' }).click();
    await expect(pageA.getByTestId('labs-attempt-feedback')).toBeVisible();
    expect(startRequests).toBe(1);

    // 3. Volta à Home no contexto A e confirma retomada pessoal
    await pageA.goto('/');
    await expect(pageA.getByRole('link', { name: /Continuar/i })).toBeVisible();

    // 4. Contexto B (outra pessoa/sessão) NÃO recebe progresso privado do contexto A
    const contextB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageB = await contextB.newPage();
    await pageB.goto('/');
    await expect(pageB.getByText(/Seu progresso/i)).toHaveCount(0);
    await expect(pageB.getByRole('link', { name: 'Explorar Academy' })).toBeVisible();

    await contextA.close();
    await contextB.close();
  });

  test('Mobile (360px): ordem visual desafio -> caminhos -> leituras', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
    const page = await context.newPage();

    await page.goto('/');

    const desafioBox = await page
      .getByRole('heading', { name: /A IA inventou um prazo/i })
      .boundingBox();
    const caminhosBox = await page
      .getByRole('heading', { name: 'Escolha seu objetivo' })
      .boundingBox();
    const leiturasBox = await page
      .getByRole('heading', { name: 'Leituras recentes' })
      .boundingBox();

    expect(desafioBox).not.toBeNull();
    expect(caminhosBox).not.toBeNull();
    expect(leiturasBox).not.toBeNull();

    expect(desafioBox!.y).toBeLessThan(caminhosBox!.y);
    expect(caminhosBox!.y).toBeLessThan(leiturasBox!.y);

    await page.screenshot({
      path: path.join(CAPTURES_DIR, 'home-mobile.png'),
      fullPage: true,
    });

    await context.close();
  });

  test('T2 (/buscar): resposta atrasada de "ata" não sobrescreve "atlas" e Back/Forward preserva estado', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/buscar');

    // Simula resposta atrasada para "ata" e resposta rápida para "atlas"
    await page.route('**/api/v1/search*', async (route) => {
      const url = new URL(route.request().url());
      const q = (url.searchParams.get('q') ?? '').toLowerCase();
      if (q === 'ata') {
        await new Promise((r) => setTimeout(r, 650));
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [
              {
                id: 'stale_ata',
                kind: 'guide',
                slug: 'ata-atrasada',
                title: 'Resultado atrasado de ATA (não deve vencer)',
                summary: 'Resposta lenta simulada',
                url: '/academy/trabalho',
                publishedAt: '2026-12-20T10:00:00.000Z',
                topicSlug: 'trabalho',
                exactMatch: true,
              },
            ],
            nextCursor: null,
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'fresh_atlas',
              kind: 'concept',
              slug: 'rag',
              title: 'Atlas de Conceitos: RAG',
              summary: 'Resultado atual para atlas',
              url: '/atlas/rag',
              publishedAt: '2026-12-22T10:00:00.000Z',
              topicSlug: 'desenvolvimento',
              exactMatch: true,
            },
          ],
          nextCursor: null,
        }),
      });
    });

    const searchInput = page.getByRole('searchbox', { name: /Buscar conteúdo publicado/i });
    await searchInput.fill('ata');
    // Aguarda debounce disparar "ata" e logo em seguida digita "atlas"
    await page.waitForTimeout(300);
    await searchInput.fill('atlas');

    // Aguarda tempo suficiente para a resposta atrasada de "ata" chegar depois de "atlas"
    await page.waitForTimeout(800);

    await expect(page.getByText('Atlas de Conceitos: RAG')).toBeVisible();
    await expect(page.getByText('Resultado atrasado de ATA')).toHaveCount(0);

    await page.screenshot({
      path: path.join(CAPTURES_DIR, 'buscar-desktop.png'),
      fullPage: true,
    });

    // Alternar filtro de tipo preserva q e histórico Back/Forward restaura estado
    await page.getByRole('tab', { name: 'Conceitos' }).click();
    await expect(page).toHaveURL(/\/buscar\?q=atlas&type=concept/);

    await page.goBack();
    await expect(page).toHaveURL(/\/buscar\?q=atlas/);
    await expect(searchInput).toHaveValue('atlas');
  });
});
