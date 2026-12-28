import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApiExceptionFilter } from '../src/common/api-exception.filter.js';
import { SearchPublishedContent } from '../src/modules/editorial/application/search-published-content.use-case.js';
import {
  MAX_SEARCH_QUERY_LENGTH,
  normalizeSearchText,
} from '../src/modules/editorial/domain/search-normalization.js';
import {
  InMemoryUnifiedSearchReader,
  type InMemorySearchEntry,
} from '../src/modules/editorial/infrastructure/in-memory-unified-search.reader.js';
import { SearchController } from '../src/modules/editorial/presentation/search.controller.js';

const SAMPLE_ENTRIES: InMemorySearchEntry[] = [
  {
    contentId: 'cnt_rag_concept',
    kind: 'CONCEPT',
    slug: 'rag',
    title: 'RAG',
    summary: 'Busca por fontes externas antes de gerar a resposta.',
    bodyText: 'Retrieval Augmented Generation reduz alucinações.',
    topicSlug: 'desenvolvimento',
    status: 'PUBLISHED',
    publishedAt: '2026-12-20T10:00:00.000Z',
  },
  {
    contentId: 'cnt_rag_article',
    kind: 'ARTICLE',
    slug: 'guia-pratico-de-busca-por-fontes',
    title: 'Como evitar erros em resumos corporativos',
    summary: 'Uso de RAG para checar fatos em atas de reunião.',
    bodyText: 'Artigo explicando citações e conferência.',
    topicSlug: 'trabalho',
    status: 'PUBLISHED',
    publishedAt: '2026-12-22T10:00:00.000Z',
  },
  {
    contentId: 'cnt_ata_guide',
    kind: 'GUIDE',
    slug: 'trabalho',
    title: 'IA no trabalho: reunião e ata sem prazos inventados',
    summary: 'Guia prático para conferir atas de reunião.',
    bodyText: 'Passo a passo de revisão de atas.',
    topicSlug: 'trabalho',
    status: 'PUBLISHED',
    publishedAt: '2026-12-21T10:00:00.000Z',
  },
  {
    contentId: 'cnt_draft_secret',
    kind: 'ARTICLE',
    slug: 'rascunho-rag',
    title: 'RAG secreto em rascunho',
    summary: 'Não pode aparecer na busca.',
    bodyText: 'Conteúdo não publicado.',
    topicSlug: 'desenvolvimento',
    status: 'DRAFT',
    publishedAt: null,
  },
];

describe('Etapa 15 — Busca unificada (Unit + Supertest)', () => {
  it('normaliza acentos e pontuação de forma idêntica para indexação e consulta', () => {
    expect(normalizeSearchText('  Reunião de Alinhamento: Prazos!  ')).toBe(
      'reuniao de alinhamento prazos',
    );
    expect(normalizeSearchText('reuniao')).toBe('reuniao');
  });

  it('retorna lista vazia sem erro para consulta vazia ou apenas espaços', async () => {
    const reader = new InMemoryUnifiedSearchReader(SAMPLE_ENTRIES);
    const useCase = new SearchPublishedContent(reader);

    expect(await useCase.execute({ q: '' })).toEqual({ items: [], nextCursor: null });
    expect(await useCase.execute({ q: '   ' })).toEqual({ items: [], nextCursor: null });
  });

  it('prioriza correspondência exata no título antes de menção em resumo e nunca retorna rascunhos', async () => {
    const reader = new InMemoryUnifiedSearchReader(SAMPLE_ENTRIES);
    const useCase = new SearchPublishedContent(reader);

    const res = await useCase.execute({ q: 'RAG' });
    expect(res.items.map((item) => item.id)).toEqual(['cnt_rag_concept', 'cnt_rag_article']);
    expect(res.items[0]?.exactMatch).toBe(true);
    expect(res.items[0]?.url).toBe('/atlas/rag');
  });

  it('encontra conteúdo com acento usando consulta sem acento (reuniao == reunião)', async () => {
    const reader = new InMemoryUnifiedSearchReader(SAMPLE_ENTRIES);
    const useCase = new SearchPublishedContent(reader);

    const withAccent = await useCase.execute({ q: 'reunião' });
    const withoutAccent = await useCase.execute({ q: 'reuniao' });

    expect(withAccent.items.map((i) => i.id)).toEqual(withoutAccent.items.map((i) => i.id));
    expect(withoutAccent.items.some((i) => i.id === 'cnt_ata_guide')).toBe(true);
  });

  it('GET /api/v1/search valida limite de 100 caracteres, filtros e cursor compatível via Supertest', async () => {
    const reader = new InMemoryUnifiedSearchReader(SAMPLE_ENTRIES);
    const moduleRef = await Test.createTestingModule({
      controllers: [SearchController],
      providers: [
        {
          provide: SearchPublishedContent,
          useFactory: () => new SearchPublishedContent(reader),
        },
      ],
    }).compile();

    const app = moduleRef.createNestApplication();
    app.useGlobalFilters(new ApiExceptionFilter());
    await app.init();

    try {
      const emptyRes = await request(app.getHttpServer()).get('/api/v1/search?q=').expect(200);
      expect(emptyRes.body).toEqual({ items: [], nextCursor: null });

      const tooLong = 'a'.repeat(MAX_SEARCH_QUERY_LENGTH + 1);
      await request(app.getHttpServer()).get(`/api/v1/search?q=${tooLong}`).expect(400);

      const page1 = await request(app.getHttpServer())
        .get('/api/v1/search?q=RAG&limit=1')
        .expect(200);
      expect(page1.body.items).toHaveLength(1);
      expect(page1.body.items[0].id).toBe('cnt_rag_concept');
      expect(page1.body.nextCursor).toEqual(expect.any(String));

      // Cursor válido para os mesmos filtros traz página 2
      const page2 = await request(app.getHttpServer())
        .get(`/api/v1/search?q=RAG&limit=1&cursor=${encodeURIComponent(page1.body.nextCursor)}`)
        .expect(200);
      expect(page2.body.items).toHaveLength(1);
      expect(page2.body.items[0].id).toBe('cnt_rag_article');
      expect(page2.body.nextCursor).toBeNull();

      // Cursor usado com outro tipo deve ser rejeitado (400)
      await request(app.getHttpServer())
        .get(
          `/api/v1/search?q=RAG&type=concept&cursor=${encodeURIComponent(page1.body.nextCursor)}`,
        )
        .expect(400);
    } finally {
      await app.close();
    }
  });
});
