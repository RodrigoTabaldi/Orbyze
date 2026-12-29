import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const CAPTURES_DIR = path.resolve(process.cwd(), '../../../projeto/evidencias/capturas/etapa-15');
mkdirSync(CAPTURES_DIR, { recursive: true });

test.describe('Etapa 15 — Página inicial e busca unificada (E2E)', () => {
  test('Desktop: apresenta os destaques e acessos da página inicial', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Tudo sobre IA, em um só lugar.' }),
    ).toBeVisible();
    for (const name of [
      'Notícias em destaque',
      'Assuntos em pauta',
      'Da comunidade',
      'Aprenda IA no seu ritmo',
      'Artigos científicos',
      'Continue aprendendo',
      'Explore a plataforma',
    ]) {
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    }
    const homeNewsCards = page.locator('section[aria-labelledby="home-noticias"] article');
    const homeNewsCount = await homeNewsCards.count();
    expect(homeNewsCount).toBeLessThanOrEqual(6);
    if (homeNewsCount === 0) {
      await expect(page.getByTestId('home-news-empty')).toBeVisible();
    } else {
      const firstNewsHref = await homeNewsCards.first().locator('a').getAttribute('href');
      expect(firstNewsHref).toMatch(/^\/radar\//);
      await expect(page.locator('[aria-label="Notícias principais"] article')).toHaveCount(
        Math.min(2, homeNewsCount),
      );
      if (homeNewsCount > 2) {
        await expect(page.locator('[aria-label="Mais notícias"] article')).toHaveCount(
          homeNewsCount - 2,
        );
      }
      // Consistência: os destaques da Home pertencem à seleção de Notícias no Radar
      await page.goto('/radar?type=news');
      await expect(page.locator(`a[href="${firstNewsHref}"]`).first()).toBeVisible();
      await page.goto('/');
    }
    await expect(page.getByRole('link', { name: /RAG e modelos de linguagem/ })).toHaveAttribute(
      'href',
      /arxiv\.org/,
    );
    await expect(
      page.getByRole('link', { name: /Livro aberto com páginas que se transformam em órbitas/ }),
    ).toHaveAttribute('href', '/academy');
    const newsBox = await page.getByRole('heading', { name: 'Notícias em destaque' }).boundingBox();
    const communityBox = await page.getByRole('heading', { name: 'Da comunidade' }).boundingBox();
    expect(newsBox).not.toBeNull();
    expect(communityBox).not.toBeNull();
    expect(communityBox!.x).toBeGreaterThan(newsBox!.x);
    const researchBox = await page
      .getByRole('heading', { name: 'Artigos científicos' })
      .boundingBox();
    expect(researchBox).not.toBeNull();
    expect(Math.abs(researchBox!.x - newsBox!.x)).toBeLessThan(5);
    expect(researchBox!.y).toBeGreaterThan(newsBox!.y);
    const papers = page.locator('section[aria-labelledby="home-pesquisa"] article');
    await expect(papers).toHaveCount(3);
    const firstPaper = await papers.nth(0).boundingBox();
    const secondPaper = await papers.nth(1).boundingBox();
    const thirdPaper = await papers.nth(2).boundingBox();
    expect(firstPaper).not.toBeNull();
    expect(secondPaper).not.toBeNull();
    expect(thirdPaper).not.toBeNull();
    expect(secondPaper!.x).toBeGreaterThan(firstPaper!.x);
    expect(thirdPaper!.x).toBeGreaterThan(secondPaper!.x);
    expect(
      Math.max(
        firstPaper!.y + firstPaper!.height,
        secondPaper!.y + secondPaper!.height,
        thirdPaper!.y + thirdPaper!.height,
      ),
    ).toBeLessThan(800);
    const topicsBox = await page.getByRole('heading', { name: 'Assuntos em pauta' }).boundingBox();
    expect(topicsBox).not.toBeNull();
    expect(topicsBox!.y).toBeGreaterThan(communityBox!.y);
    expect(topicsBox!.y).toBeLessThan(800);
  });

  test('Desktop amplo: notícias e primeira área ocupam a tela de forma equilibrada', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1900, height: 918 });
    await page.goto('/');
    const research = await page.locator('section[aria-labelledby="home-pesquisa"]').boundingBox();
    const topics = await page.locator('section[aria-labelledby="home-temas"]').boundingBox();
    expect(research).not.toBeNull();
    expect(topics).not.toBeNull();
    const researchBottom = research!.y + research!.height;
    expect(researchBottom).toBeLessThanOrEqual(918);
    expect(topics!.x).toBeGreaterThan(research!.x);
  });

  test('Mobile: página inicial mantém as seções em ordem e sem rolagem lateral', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/');
    const headings = [
      'Notícias em destaque',
      'Artigos científicos',
      'Da comunidade',
      'Assuntos em pauta',
      'Continue aprendendo',
      'Explore a plataforma',
    ];
    let previousTop = 0;
    for (const name of headings) {
      const box = await page.getByRole('heading', { name, exact: true }).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThan(previousTop);
      previousTop = box!.y;
    }
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width);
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
