import { ApiDomainError } from '../src/common/api-error.js';
import { sanitizeLogPayload } from '../src/common/log-sanitizer.js';
import type { ArticleEntity } from '../src/modules/editorial/domain/article.entity.js';
import { ListPublishedArticles } from '../src/modules/editorial/application/list-published-articles.use-case.js';
import { InMemoryArticleReader } from '../src/modules/editorial/infrastructure/in-memory-article.reader.js';

function makeArticle(overrides: {
  id: string;
  slug: string;
  title: string;
  topic?: string | null;
  status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt?: string | null;
}): ArticleEntity {
  const status = overrides.status ?? 'PUBLISHED';
  const publishedDate =
    overrides.publishedAt === null
      ? null
      : new Date(overrides.publishedAt ?? '2026-01-10T12:00:00.000Z');

  return {
    id: overrides.id,
    slug: overrides.slug,
    topic: overrides.topic === undefined ? 'trabalho' : overrides.topic,
    status,
    publishedAt: status === 'PUBLISHED' ? publishedDate : null,
    publishedRevision:
      status === 'PUBLISHED'
        ? {
            id: `rev_${overrides.id}`,
            number: 1,
            title: overrides.title,
            summary: `Resumo de ${overrides.title}`,
            type: 'analysis',
            featured: false,
            readingMinutes: 4,
            eventDate: null,
            reviewedAt: null,
            createdAt: publishedDate ?? new Date('2026-01-10T11:00:00.000Z'),
          }
        : null,
  };
}

describe('ListPublishedArticles (sem inicializar NestJS)', () => {
  it('T1: ordena a3 e a2 com mesma hora e a1 mais antigo com limit=1 e nextCursor nulo ao final', async () => {
    const reader = new InMemoryArticleReader([
      makeArticle({
        id: 'art_01J0000000000000000000001',
        slug: 'artigo-a1',
        title: 'Artigo A1',
        publishedAt: '2026-01-09T12:00:00.000Z',
      }),
      makeArticle({
        id: 'art_01J0000000000000000000002',
        slug: 'artigo-a2',
        title: 'Artigo A2',
        publishedAt: '2026-01-10T12:00:00.000Z',
      }),
      makeArticle({
        id: 'art_01J0000000000000000000003',
        slug: 'artigo-a3',
        title: 'Artigo A3',
        publishedAt: '2026-01-10T12:00:00.000Z',
      }),
      makeArticle({
        id: 'art_01J0000000000000000000099',
        slug: 'rascunho-oculto',
        title: 'Rascunho',
        status: 'DRAFT',
        publishedAt: null,
      }),
    ]);

    const useCase = new ListPublishedArticles(reader);

    const p1 = await useCase.execute({ limit: 1, topic: 'trabalho' });
    expect(p1.items.map((i) => i.id)).toEqual(['art_01J0000000000000000000003']);
    expect(p1.nextCursor).not.toBeNull();

    const p2 = await useCase.execute({ limit: 1, topic: 'trabalho', cursor: p1.nextCursor });
    expect(p2.items.map((i) => i.id)).toEqual(['art_01J0000000000000000000002']);
    expect(p2.nextCursor).not.toBeNull();

    const p3 = await useCase.execute({ limit: 1, topic: 'trabalho', cursor: p2.nextCursor });
    expect(p3.items.map((i) => i.id)).toEqual(['art_01J0000000000000000000001']);
    expect(p3.nextCursor).toBeNull();
  });

  it('T2: inserir artigo mais novo após página 1 não repete itens ao continuar pelo cursor', async () => {
    const reader = new InMemoryArticleReader([
      makeArticle({
        id: 'art_01J0000000000000000000003',
        slug: 'a3',
        title: 'A3',
        publishedAt: '2026-01-10T12:00:00.000Z',
      }),
      makeArticle({
        id: 'art_01J0000000000000000000002',
        slug: 'a2',
        title: 'A2',
        publishedAt: '2026-01-10T12:00:00.000Z',
      }),
      makeArticle({
        id: 'art_01J0000000000000000000001',
        slug: 'a1',
        title: 'A1',
        publishedAt: '2026-01-09T12:00:00.000Z',
      }),
    ]);

    const useCase = new ListPublishedArticles(reader);
    const firstPage = await useCase.execute({ limit: 1 });
    expect(firstPage.items.map((i) => i.id)).toEqual(['art_01J0000000000000000000003']);

    reader.addArticle(
      makeArticle({
        id: 'art_01J0000000000000000000004',
        slug: 'a4-novo',
        title: 'A4 Novo',
        publishedAt: '2026-01-11T12:00:00.000Z',
      }),
    );

    const nextPage = await useCase.execute({ limit: 1, cursor: firstPage.nextCursor });
    expect(nextPage.items.map((i) => i.id)).toEqual(['art_01J0000000000000000000002']);

    const restarted = await useCase.execute({ limit: 1 });
    expect(restarted.items.map((i) => i.id)).toEqual(['art_01J0000000000000000000004']);
  });

  it('rejeita cursor quando o filtro de tema muda (INVALID_CURSOR)', async () => {
    const reader = new InMemoryArticleReader([
      makeArticle({
        id: 'art_01J0000000000000000000002',
        slug: 'a2',
        title: 'A2',
        topic: 'trabalho',
        publishedAt: '2026-01-10T12:00:00.000Z',
      }),
      makeArticle({
        id: 'art_01J0000000000000000000001',
        slug: 'a1',
        title: 'A1',
        topic: 'trabalho',
        publishedAt: '2026-01-09T12:00:00.000Z',
      }),
    ]);

    const useCase = new ListPublishedArticles(reader);
    const p1 = await useCase.execute({ limit: 1, topic: 'trabalho' });
    expect(p1.nextCursor).not.toBeNull();

    await expect(
      useCase.execute({ limit: 1, topic: 'estudos', cursor: p1.nextCursor }),
    ).rejects.toMatchObject({
      code: 'INVALID_CURSOR',
      statusCode: 400,
    });
  });

  it('rejeita limite inválido e retorna lista vazia corretamente', async () => {
    const useCase = new ListPublishedArticles(new InMemoryArticleReader([]));

    const empty = await useCase.execute({ limit: 12 });
    expect(empty).toEqual({ items: [], nextCursor: null });

    await expect(useCase.execute({ limit: 51 })).rejects.toBeInstanceOf(ApiDomainError);
    await expect(useCase.execute({ limit: 0 })).rejects.toMatchObject({
      code: 'INVALID_QUERY',
      statusCode: 400,
    });
  });

  it('sanitiza cookies, credenciais, textos de usuário e respostas de exercício nos logs', () => {
    const sanitized = sanitizeLogPayload({
      event: 'http_request',
      requestId: 'req-123',
      durationMs: 4.2,
      cookie: 'session=abc',
      authorization: 'Bearer xyz',
      password: 'secret',
      userText: 'Comentário privado do usuário',
      selectedOption: 'option-a',
      exerciseResponse: 'Minha resposta',
      nested: {
        token: 'tok',
        answer: '42',
        safe: 'ok',
      },
    });

    expect(sanitized).toEqual({
      event: 'http_request',
      requestId: 'req-123',
      durationMs: 4.2,
      nested: {
        safe: 'ok',
      },
    });
  });
});
