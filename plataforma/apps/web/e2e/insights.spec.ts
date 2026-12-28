import path from 'node:path';
import { expect, test } from '@playwright/test';
const capture = (name: string) =>
  path.resolve(process.cwd(), '../../../projeto/evidencias/capturas/etapa-18', name);
test('painel público mostra grupo elegível, período e navegação', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/insights');
  await expect(
    page.getByRole('heading', { name: 'O que estamos praticando juntos' }),
  ).toBeVisible();
  await expect(page.getByText('Estudos', { exact: true })).toBeVisible();
  await expect(page.getByText('10', { exact: true })).toBeVisible();
  await expect(page.getByText(/Visitantes sem conta/)).toBeVisible();
  await page.screenshot({ path: capture('insights-publico.png'), fullPage: true });
});
test('privado mostra coorte e taxa nula sem simular zero', async ({ page, context }) => {
  await page.goto('/admin/insights');
  await expect(page.getByRole('heading', { name: 'Acesso restrito' })).toBeVisible();
  await context.addCookies([{ name: 'admin', value: '1', domain: '127.0.0.1', path: '/' }]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/admin/insights');
  for (const value of ['60 / 100 pessoas', '28 / 40 pessoas', '12 / 48 pessoas'])
    await expect(page.getByText(value, { exact: false })).toBeVisible();
  await page.screenshot({ path: capture('insights-privado.png'), fullPage: true });
  await context.addCookies([{ name: 'empty', value: '1', domain: '127.0.0.1', path: '/' }]);
  await page.reload();
  await expect(page.getByText('Sem base para calcular')).toHaveCount(3);
});
test('painel público é legível em celular sem rolagem horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/insights');
  await expect(
    page.getByRole('heading', { name: 'O que estamos praticando juntos' }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
