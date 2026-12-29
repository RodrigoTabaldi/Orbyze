import { describe, expect, it } from 'vitest';
import type { PublishedArticleItem } from '@orbyze/contracts';
import { buildRadarHref, resolveNewsDestination, splitFeaturedArticle } from '@/lib/radar-helpers';

const SAMPLE_ITEMS: PublishedArticleItem[] = [
  {
    id: 'art_3',
    slug: 'como-conferir-uma-ata-com-ia',
    type: 'analysis',
    featured: true,
    title: 'Como conferir uma ata resumida por IA sem inventar prazos',
    summary: 'Resumo 3',
    topic: 'trabalho',
    readingMinutes: 3,
    eventDate: null,
    publishedAt: '2026-01-12T12:00:00.000Z',
    reviewedAt: null,
  },
  {
    id: 'art_2',
    slug: 'o-que-muda-com-busca-por-fontes',
    type: 'analysis',
    featured: false,
    title: 'O que muda quando o assistente busca fontes antes de responder',
    summary: 'Resumo 2',
    topic: 'estudos',
    readingMinutes: 3,
    eventDate: null,
    publishedAt: '2026-01-11T12:00:00.000Z',
    reviewedAt: '2026-01-12T15:00:00.000Z',
  },
  {
    id: 'art_1',
    slug: 'quando-consultar-um-manual-com-rag',
    type: 'editorial_guide',
    featured: false,
    title: 'Quando usar um assistente com consulta a manuais técnicos',
    summary: 'Resumo 1',
    topic: 'desenvolvimento',
    readingMinutes: 3,
    eventDate: null,
    publishedAt: '2026-01-10T12:00:00.000Z',
    reviewedAt: null,
  },
];

describe('radar-helpers', () => {
  it('T1: separa análise em destaque sem repetir o título na lista abaixo', () => {
    const { featured, remaining } = splitFeaturedArticle(SAMPLE_ITEMS, false);

    expect(featured?.id).toBe('art_3');
    expect(remaining.map((i) => i.id)).toEqual(['art_2', 'art_1']);

    const allTitles = [featured!.title, ...remaining.map((i) => i.title)];
    expect(allTitles).toHaveLength(3);
    expect(new Set(allTitles).size).toBe(3);
  });

  it('não repete bloco de destaque em páginas com cursor', () => {
    const { featured, remaining } = splitFeaturedArticle(SAMPLE_ITEMS, true);
    expect(featured).toBeNull();
    expect(remaining).toHaveLength(3);
  });

  it('monta URLs do Radar preservando filtros de tema, tipo e cursor', () => {
    expect(buildRadarHref({})).toBe('/radar');
    expect(buildRadarHref({ topic: 'trabalho' })).toBe('/radar?topic=trabalho');
    expect(buildRadarHref({ topic: 'trabalho', type: 'analysis' })).toBe(
      '/radar?topic=trabalho&type=analysis',
    );
    expect(buildRadarHref({ type: 'editorial_guide', cursor: 'abc' })).toBe(
      '/radar?type=editorial_guide&cursor=abc',
    );
  });

  it('resolve destino externo para notícia com sourceUrl válida e fallback interno caso contrário', () => {
    expect(resolveNewsDestination('noticia-1', 'https://openai.com/news/gpt-5')).toEqual({
      href: 'https://openai.com/news/gpt-5',
      external: true,
    });
    expect(resolveNewsDestination('noticia-2', null)).toEqual({
      href: '/radar/noticia-2',
      external: false,
    });
    expect(resolveNewsDestination('noticia-3', 'javascript:alert(1)')).toEqual({
      href: '/radar/noticia-3',
      external: false,
    });
  });
});
