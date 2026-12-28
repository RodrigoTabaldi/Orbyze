import { expect, test } from '@playwright/test';

test.describe('Etapa 10 — Orbyze Academy e trilhas', () => {
  test('catálogo /academy exibe os 3 guias sem login e progresso inicial 0 de 2', async ({
    page,
  }) => {
    await page.goto('/academy', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Aprenda com exemplos');
    await expect(page.getByRole('heading', { name: 'IA para estudos' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'IA no trabalho' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Desenvolvimento com IA' })).toBeVisible();

    const zeroProgress = page.getByText('0 de 2 exercícios');
    await expect(zeroProgress.first()).toBeVisible();
  });

  test('detalhe /academy/trabalho e rota de aula exibem exemplo de Ana, índice navegável e sem gabarito privado no HTML', async ({
    page,
  }) => {
    await page.goto('/academy/trabalho', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { level: 1, name: 'IA no trabalho' })).toBeVisible();
    await expect(page.getByText('Ana envia o contrato amanhã').first()).toBeVisible();
    await expect(page.getByRole('navigation', { name: /Índice navegável/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Contexto/i }).first()).toBeVisible();

    // T3 no HTML público: justificativa privada da fixture não aparece antes de responder
    const html = await page.content();
    expect(html).not.toContain('correctOptionId');
    expect(html).not.toContain('Sexta-feira é a data da revisão do orçamento feita por Caio.');

    // Navega para a aula 2 (Exemplo anotado)
    await page.goto('/academy/trabalho/aulas/2', { waitUntil: 'networkidle' });
    await expect(page.getByText('AULA 02 DE 05')).toBeVisible();
    await expect(page.getByText('Ana envia o contrato amanhã').first()).toBeVisible();
  });

  test('sequência Radar -> Atlas (Contexto) -> Academy (IA no trabalho) funciona por links reais', async ({
    page,
  }) => {
    await page.goto('/radar/como-conferir-uma-ata-com-ia', { waitUntil: 'networkidle' });

    const atlasLink = page.getByRole('link', { name: /Explorar conceito no Atlas/i });
    await expect(atlasLink).toBeVisible();
    await atlasLink.click();

    await page.waitForURL('**/atlas/contexto');
    await expect(page.getByRole('heading', { level: 1, name: 'Contexto' })).toBeVisible();

    const academyLink = page.getByRole('link', { name: /Praticar na Academy/i });
    await expect(academyLink).toBeVisible();
    await academyLink.click();

    await page.waitForURL('**/academy/trabalho');
    await expect(page.getByRole('heading', { level: 1, name: 'IA no trabalho' })).toBeVisible();
  });
});
