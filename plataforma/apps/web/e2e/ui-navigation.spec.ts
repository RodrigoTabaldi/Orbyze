import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOTS_DIR = path.resolve(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'projeto',
  'evidencias',
  'capturas',
  'etapa-06',
);

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
});

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
}

test.describe('Etapa 06 — Interface, acessibilidade e navegação responsiva', () => {
  test('T1: em 360px com título de 120 caracteres não há overflow lateral e captura antes e depois de abrir o menu', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/dev/componentes', { waitUntil: 'domcontentloaded' });

    const longTitleCard = page.getByTestId('t1-long-title-card');
    await expect(longTitleCard).toBeVisible();
    await expect(longTitleCard).toContainText(
      'Como conferir uma ata de reuniao gerada por inteligencia artificial sem inventar prazos nem trocar responsaveis no plano',
    );

    await assertNoHorizontalOverflow(page);

    // Verifica que botões principais respeitam área de toque mínima (44px)
    const menuTrigger = page.getByRole('button', { name: 'Abrir menu de navegação' });
    await expect(menuTrigger).toBeVisible();
    const box = await menuTrigger.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 't1-360px-antes-menu.png'),
      fullPage: false,
    });

    await menuTrigger.click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText('Descoberta', { exact: true })).toBeVisible();
    await expect(drawer.getByText('Aprendizagem', { exact: true })).toBeVisible();
    await expect(drawer.getByText('Participação', { exact: true })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 't1-360px-depois-menu.png'),
      fullPage: false,
    });
  });

  test('T2: atalho de pular navegação, teclado no menu, Escape restaurando foco e leitura do novo título na rota', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/dev/componentes', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('t1-long-title-card')).toBeVisible();

    // 1. Primeiro Tab ativa o link "Pular para o conteúdo principal"
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'Pular para o conteúdo principal' });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#conteudo-principal')).toBeFocused();

    // 2. Abre menu pelo teclado, percorre links e fecha com Escape verificando retorno do foco
    const menuTrigger = page.getByRole('button', { name: 'Abrir menu de navegação' });
    await menuTrigger.focus();
    await expect(menuTrigger).toBeFocused();
    await page.keyboard.press('Enter');

    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(menuTrigger).toBeFocused();

    // 3. Abre novamente e escolhe rota funcional ("Início") verificando novo <h1>
    await page.keyboard.press('Enter');
    await expect(drawer).toBeVisible();
    const homeLink = drawer.getByRole('link', { name: /Início/i });
    await homeLink.click();

    await page.waitForURL('**/');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: /Tudo sobre IA, em um só lugar\./i,
      }),
    ).toBeVisible();
  });

  test('T3: resposta lenta -> erro -> Tentar novamente recupera sem duplicatas e remove alerta antigo', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/dev/componentes', { waitUntil: 'domcontentloaded' });

    const simulator = page.getByTestId('t3-recovery-simulator');
    await simulator.scrollIntoViewIfNeeded();
    await expect(simulator.getByTestId('t3-articles-list').locator('li')).toHaveCount(2);

    await simulator.getByRole('button', { name: 'Simular resposta lenta e erro' }).click();

    // Espera o erro aparecer após o atraso lento
    const errorAlert = simulator.getByRole('alert');
    await expect(errorAlert).toBeVisible();
    await expect(errorAlert).toContainText('Falha temporária de rede ao buscar artigos');

    // Clica em "Tentar novamente" e confirma desaparecimento do alerta + ausência de duplicatas
    await simulator.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(errorAlert).toBeHidden();
    const listItems = simulator.getByTestId('t3-articles-list').locator('li');
    await expect(listItems).toHaveCount(2);

    const titles = await listItems.locator('h3').allTextContents();
    expect(new Set(titles).size).toBe(2);
  });

  test('captura responsiva em 360px, 768px e 1440px + ampliação de 200% sem rolagem horizontal', async ({
    page,
  }) => {
    const viewports = [
      { width: 360, height: 800, file: 'home-360px.png' },
      { width: 768, height: 1024, file: 'home-768px.png' },
      { width: 1440, height: 900, file: 'home-1440px.png' },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('main')).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, vp.file),
        fullPage: false,
      });
    }

    // Validação de ampliação de texto em 200% no desktop e em 360px sem rolagem lateral indevida
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/dev/componentes', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('t1-long-title-card')).toBeVisible();
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await assertNoHorizontalOverflow(page);
  });
});
