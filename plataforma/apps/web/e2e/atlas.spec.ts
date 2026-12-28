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
  'etapa-09',
);

test.describe('Orbyze Atlas interativo e alternativa semântica', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  });

  test('T1 + busca por sinônimo + capturas do mesmo conceito (mapa desktop e lista mobile)', async ({
    page,
  }) => {
    // 1. Desktop (1440px): abre /atlas/contexto com mapa React Flow à esquerda e definição à direita
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/atlas/contexto', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: 'Contexto' })).toBeVisible();
    await expect(page.getByTestId('atlas-reactflow-canvas')).toBeVisible();
    await expect(page.getByText('Entender o que o modelo recebeu')).toBeVisible();
    await expect(page.getByRole('link', { name: /Praticar na Academy/i })).toHaveAttribute(
      'href',
      '/academy/trabalho',
    );

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'atlas-contexto-desktop.png'),
      fullPage: true,
    });

    // 2. Busca por sinônimo "geração aumentada" deve abrir RAG com 2 pré-requisitos
    const searchInput = page.getByLabel('Buscar conceito ou sinônimo no Atlas');
    await searchInput.fill('geração aumentada');
    await page.getByRole('button', { name: 'Abrir conceito' }).click();

    await expect(page).toHaveURL(/\/atlas\/rag/);
    await expect(
      page.getByRole('heading', { level: 2, name: /Geração aumentada por recuperação \(RAG\)/i }),
    ).toBeVisible();
    await expect(page.getByText('Pré-requisitos (2)')).toBeVisible();

    // 3. Mobile (360px): abre lista semântica primeiro sem montar o canvas React Flow
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/atlas/contexto', { waitUntil: 'networkidle' });

    await expect(page.getByText('CONCEITOS CONECTADOS (6)')).toBeVisible();
    await expect(page.getByTestId('atlas-reactflow-canvas')).toHaveCount(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'atlas-contexto-mobile-lista.png'),
      fullPage: true,
    });
  });

  test('T3: /atlas/contexto com JavaScript indisponível lê definição, navega vínculos, inicia guia e volta mantendo contexto', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    try {
      await page.goto('/atlas/contexto');
      await expect(page.getByRole('heading', { level: 1, name: 'Contexto' })).toBeVisible();
      await expect(page.getByText('Entender o que o modelo recebeu')).toBeVisible();
      await expect(page.getByTestId('atlas-reactflow-canvas')).toHaveCount(0);

      // Navega pelo vínculo de pré-requisito para Token na alternativa semântica
      await page.getByRole('link', { name: '← Token' }).click();
      await expect(page).toHaveURL(/\/atlas\/token/);
      await expect(page.getByRole('heading', { level: 1, name: 'Token' })).toBeVisible();

      // Volta pelo histórico e confirma seleção de Contexto
      await page.goBack();
      await expect(page).toHaveURL(/\/atlas\/contexto/);
      await expect(page.getByRole('heading', { level: 1, name: 'Contexto' })).toBeVisible();

      // Confirma o link direto para iniciar o guia trabalho pela alternativa semântica
      const academyLink = page.getByRole('link', { name: /Praticar na Academy/i });
      await expect(academyLink).toHaveAttribute('href', '/academy/trabalho');
    } finally {
      await context.close();
    }
  });
});
