import { GetPublishedArticleBySlug } from '../src/modules/editorial/application/get-published-article-by-slug.use-case.js';
import { ListPublishedArticles } from '../src/modules/editorial/application/list-published-articles.use-case.js';
import {
  calculateReadingMinutes,
  countVisibleWords,
  resolveApplicableReviewedAt,
} from '../src/modules/editorial/domain/reading-time.js';
import {
  DEFAULT_IN_MEMORY_ARTICLES,
  InMemoryArticleReader,
} from '../src/modules/editorial/infrastructure/in-memory-article.reader.js';

function repeatWords(count: number): string {
  return Array.from({ length: count }, (_, idx) => `palavra${idx + 1}`).join(' ');
}

describe('Etapa 08 — Radar: cálculo de leitura (T2), detalhe por slug e filtro de tipo', () => {
  it('T2: 200 palavras -> 1 min, 201 palavras -> 2 min, imune a marcação de editor, e reviewedAt apenas quando aplicável', () => {
    const body200 = repeatWords(200);
    const body201 = repeatWords(201);

    expect(countVisibleWords(body200)).toBe(200);
    expect(calculateReadingMinutes(body200)).toBe(1);

    expect(countVisibleWords(body201)).toBe(201);
    expect(calculateReadingMinutes(body201)).toBe(2);

    // Marcação HTML/Tiptap e Markdown não pode alterar a contagem de palavras visíveis
    const wrapped200 = `
      <article>
        <h1>${repeatWords(10)}</h1>
        <p><strong>${repeatWords(90)}</strong> <a href="https://doi.org/10.6028/NIST.AI.600-1">${repeatWords(50)}</a></p>
        <!-- comentario oculto que nao deve contar -->
        <blockquote>${repeatWords(50)}</blockquote>
      </article>
    `;
    expect(countVisibleWords(wrapped200)).toBe(200);
    expect(calculateReadingMinutes(wrapped200)).toBe(1);

    const markdown200 = `## **${repeatWords(100)}**\n\n> [${repeatWords(100)}](https://arxiv.org/abs/2005.11401)`;
    expect(countVisibleWords(markdown200)).toBe(200);
    expect(calculateReadingMinutes(markdown200)).toBe(1);

    // Data de revisão só aparece quando posterior à publicação
    const pub = new Date('2026-01-12T12:00:00.000Z');
    expect(resolveApplicableReviewedAt(pub, null)).toBeNull();
    expect(resolveApplicableReviewedAt(pub, new Date('2026-01-12T12:00:00.000Z'))).toBeNull();
    expect(resolveApplicableReviewedAt(pub, new Date('2026-01-11T12:00:00.000Z'))).toBeNull();
    expect(resolveApplicableReviewedAt(pub, new Date('2026-01-13T09:00:00.000Z'))).toBe(
      '2026-01-13T09:00:00.000Z',
    );
  });

  it('aplica filtro de tipo + tema antes da paginação e rejeita cursor se o tipo mudar', async () => {
    const reader = new InMemoryArticleReader(DEFAULT_IN_MEMORY_ARTICLES);
    const useCase = new ListPublishedArticles(reader);

    const p1 = await useCase.execute({ limit: 1, type: 'analysis' });
    expect(p1.items).toHaveLength(1);
    expect(p1.items[0]?.type).toBe('analysis');
    expect(p1.nextCursor).not.toBeNull();

    const p2 = await useCase.execute({ limit: 1, type: 'analysis', cursor: p1.nextCursor });
    expect(p2.items).toHaveLength(1);
    expect(p2.items[0]?.type).toBe('analysis');
    expect(p2.nextCursor).toBeNull();

    await expect(
      useCase.execute({ limit: 1, type: 'editorial_guide', cursor: p1.nextCursor }),
    ).rejects.toMatchObject({ code: 'INVALID_CURSOR', statusCode: 400 });
  });

  it('GetPublishedArticleBySlug retorna detalhe publicado, bloqueia rascunho/arquivado com 404 ARTICLE_NOT_FOUND e mantém artigo legível sem conceito/guia', async () => {
    const reader = new InMemoryArticleReader(DEFAULT_IN_MEMORY_ARTICLES);
    const useCase = new GetPublishedArticleBySlug(reader);

    const detail = await useCase.execute('como-conferir-uma-ata-com-ia');
    expect(detail.slug).toBe('como-conferir-uma-ata-com-ia');
    expect(detail.type).toBe('analysis');
    expect(detail.sources.length).toBeGreaterThan(0);
    expect(detail.concept?.slug).toBe('janela-de-contexto');
    expect(detail.guide?.slug).toBe('trabalho');
    expect(detail.reviewedAt).toBeNull();

    const withReview = await useCase.execute('o-que-muda-com-busca-por-fontes');
    expect(withReview.reviewedAt).toBe('2026-01-12T15:00:00.000Z');

    // Rascunho -> 404 ARTICLE_NOT_FOUND
    await expect(useCase.execute('rascunho-em-revisao-editorial')).rejects.toMatchObject({
      code: 'ARTICLE_NOT_FOUND',
      statusCode: 404,
    });

    // Após arquivamento -> 404 ARTICLE_NOT_FOUND
    reader.archiveBySlug('como-conferir-uma-ata-com-ia');
    await expect(useCase.execute('como-conferir-uma-ata-com-ia')).rejects.toMatchObject({
      code: 'ARTICLE_NOT_FOUND',
      statusCode: 404,
    });
  });
});
