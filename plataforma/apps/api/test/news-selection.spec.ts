import {
  DEFAULT_NEWS_SELECTION_CONFIG,
  MAX_HOME_HIGHLIGHTS_SIZE,
  MAX_NEWS_SELECTION_SIZE,
  computeNewsSelection,
  type NewsEditorialOverrideInput,
  type NewsSelectionCandidate,
} from '../src/modules/editorial/domain/news-selection.js';
import { NewsSelectionUseCases } from '../src/modules/editorial/application/news-selection.use-cases.js';
import { InMemoryNewsSelectionRepository } from '../src/modules/editorial/infrastructure/in-memory-news-selection.repository.js';
import type { WebRevalidationPort } from '../src/modules/editorial/application/editorial-admin.port.js';

function makeCandidate(
  overrides: Partial<NewsSelectionCandidate> & { contentId: string },
): NewsSelectionCandidate {
  const idx = overrides.contentId.replace(/\D/g, '') || '1';
  return {
    slug: `noticia-${overrides.contentId}`,
    kind: 'ARTICLE',
    status: 'PUBLISHED',
    articleType: 'news',
    title: `Notícia ${overrides.contentId}`,
    summary: 'Resumo completo com contexto suficiente para avaliação editorial.',
    topic: `tema-${Number(idx) % 5}`,
    publishedAt: new Date('2026-12-28T12:00:00.000Z'),
    eventDate: new Date('2026-12-28T10:00:00.000Z'),
    reviewedAt: new Date('2026-12-28T11:30:00.000Z'),
    readingMinutes: 3,
    featured: false,
    sourceLabel: `Fonte ${idx}`,
    sourceUrl: `https://exemplo-${idx}.org/materia`,
    organization: `org-${idx}`,
    eventKey: `evento-${overrides.contentId}`,
    imageUrl: `/home/img-${idx}.jpg`,
    imageAlt: `Imagem ${idx}`,
    imageAuthorized: true,
    sourcesCount: 2,
    humanReviewed: true,
    aiAssisted: false,
    isFictional: false,
    ...overrides,
  };
}

describe('computeNewsSelection (domínio)', () => {
  const now = new Date('2026-12-28T15:00:00.000Z');

  it('seleciona até 50 notícias e até 6 destaques exclusivamente dentre as 50', () => {
    const candidates: NewsSelectionCandidate[] = [];
    for (let i = 1; i <= 70; i += 1) {
      candidates.push(
        makeCandidate({
          contentId: `n_${String(i).padStart(3, '0')}`,
          topic: `tema-${i % 8}`,
          organization: `org-${i}`,
          eventKey: `evt-${i}`,
        }),
      );
    }

    const result = computeNewsSelection(candidates, [], DEFAULT_NEWS_SELECTION_CONFIG, now);
    expect(result.selectedCount).toBe(MAX_NEWS_SELECTION_SIZE);
    expect(result.items).toHaveLength(50);

    const homeItems = result.items.filter((item) => item.homeRank !== null);
    expect(homeItems).toHaveLength(MAX_HOME_HIGHLIGHTS_SIZE);
    const selectedIds = new Set(result.items.map((item) => item.contentId));
    for (const homeItem of homeItems) {
      expect(selectedIds.has(homeItem.contentId)).toBe(true);
    }
  });

  it('exclui análises, guias e rascunhos da contagem de notícias', () => {
    const candidates: NewsSelectionCandidate[] = [
      makeCandidate({ contentId: 'news-1', articleType: 'news' }),
      makeCandidate({ contentId: 'analysis-1', articleType: 'analysis' }),
      makeCandidate({ contentId: 'guide-1', articleType: 'editorial_guide' }),
      makeCandidate({ contentId: 'draft-1', status: 'DRAFT' }),
      makeCandidate({ contentId: 'archived-1', status: 'ARCHIVED' }),
      makeCandidate({ contentId: 'concept-1', kind: 'CONCEPT' }),
    ];

    const result = computeNewsSelection(candidates, [], DEFAULT_NEWS_SELECTION_CONFIG, now);
    expect(result.selectedCount).toBe(1);
    expect(result.homeCount).toBe(1);
    expect(result.items[0]?.contentId).toBe('news-1');
  });

  it('exibe menos itens quando há menos de 6 ou menos de 50 notícias elegíveis sem preencher com baixa qualidade', () => {
    const candidates: NewsSelectionCandidate[] = [
      makeCandidate({ contentId: 'n1' }),
      makeCandidate({ contentId: 'n2' }),
      makeCandidate({
        contentId: 'n3-old',
        publishedAt: new Date('2026-01-01T00:00:00.000Z'),
        eventDate: new Date('2026-01-01T00:00:00.000Z'),
      }),
    ];

    const result = computeNewsSelection(candidates, [], DEFAULT_NEWS_SELECTION_CONFIG, now);
    expect(result.selectedCount).toBe(2);
    expect(result.homeCount).toBe(2);
  });

  it('aplica diversidade por evento, tema e organização na página inicial', () => {
    const candidates: NewsSelectionCandidate[] = [
      // Mesmo evento repetido: só 1 deve entrar
      makeCandidate({
        contentId: 'evt-dup-1',
        eventKey: 'mesmo-evento',
        topic: 'modelos',
        organization: 'org-a',
        signals: { relevance: 100, impact: 100, audienceInterest: 100 },
      }),
      makeCandidate({
        contentId: 'evt-dup-2',
        eventKey: 'mesmo-evento',
        topic: 'modelos',
        organization: 'org-b',
        signals: { relevance: 95, impact: 95, audienceInterest: 95 },
      }),
      // Mesma organização (org-a): limite de 2 na Home
      makeCandidate({
        contentId: 'org-a-2',
        eventKey: 'evt-2',
        topic: 'infra',
        organization: 'org-a',
        signals: { relevance: 94, impact: 94, audienceInterest: 94 },
      }),
      makeCandidate({
        contentId: 'org-a-3',
        eventKey: 'evt-3',
        topic: 'etica',
        organization: 'org-a',
        signals: { relevance: 93, impact: 93, audienceInterest: 93 },
      }),
      // Outras organizações e temas diversos
      makeCandidate({
        contentId: 'div-1',
        eventKey: 'evt-4',
        topic: 'agentes',
        organization: 'org-c',
      }),
      makeCandidate({ contentId: 'div-2', eventKey: 'evt-5', topic: 'rag', organization: 'org-d' }),
      makeCandidate({
        contentId: 'div-3',
        eventKey: 'evt-6',
        topic: 'chips',
        organization: 'org-e',
      }),
      makeCandidate({
        contentId: 'div-4',
        eventKey: 'evt-7',
        topic: 'seguranca',
        organization: 'org-f',
      }),
    ];

    const result = computeNewsSelection(candidates, [], DEFAULT_NEWS_SELECTION_CONFIG, now);
    const selectedIds = result.items.map((i) => i.contentId);
    expect(selectedIds).not.toContain('evt-dup-2');

    const homeItems = result.items.filter((i) => i.homeRank !== null);
    const orgACount = homeItems.filter((i) => i.organization === 'org-a').length;
    expect(orgACount).toBeLessThanOrEqual(DEFAULT_NEWS_SELECTION_CONFIG.maxPerOrganizationHome);
    expect(homeItems).toHaveLength(6);
  });

  it('garante desempate determinístico por pontuação, data de publicação, data do fato e contentId', () => {
    const candidates: NewsSelectionCandidate[] = [
      makeCandidate({ contentId: 'c-beta', topic: 'a', organization: 'o1', eventKey: 'e1' }),
      makeCandidate({ contentId: 'c-alpha', topic: 'b', organization: 'o2', eventKey: 'e2' }),
    ];

    const r1 = computeNewsSelection(candidates, [], DEFAULT_NEWS_SELECTION_CONFIG, now);
    const r2 = computeNewsSelection(
      [...candidates].reverse(),
      [],
      DEFAULT_NEWS_SELECTION_CONFIG,
      now,
    );

    expect(r1.items.map((i) => i.contentId)).toEqual(['c-alpha', 'c-beta']);
    expect(r2.items.map((i) => i.contentId)).toEqual(['c-alpha', 'c-beta']);
  });

  it('remove imagens não autorizadas ou com URL insegura', () => {
    const candidates: NewsSelectionCandidate[] = [
      makeCandidate({
        contentId: 'unauth-img',
        imageUrl: 'https://cdn.example.com/foto.jpg',
        imageAuthorized: false,
      }),
      makeCandidate({
        contentId: 'unsafe-img',
        imageUrl: 'javascript:alert(1)',
        imageAuthorized: true,
      }),
      makeCandidate({
        contentId: 'ok-img',
        imageUrl: '/home/servidores-foto.jpg',
        imageAuthorized: true,
      }),
    ];

    const result = computeNewsSelection(candidates, [], DEFAULT_NEWS_SELECTION_CONFIG, now);
    const byId = new Map(result.items.map((i) => [i.contentId, i]));
    expect(byId.get('unauth-img')?.imageUrl).toBeNull();
    expect(byId.get('unsafe-img')?.imageUrl).toBeNull();
    expect(byId.get('ok-img')?.imageUrl).toBe('/home/servidores-foto.jpg');
  });

  it('respeita fixação (PIN_HOME / PIN_SELECTION) e exclusão (EXCLUDE) editorial', () => {
    const candidates: NewsSelectionCandidate[] = [
      makeCandidate({
        contentId: 'high-1',
        topic: 'a',
        organization: 'o1',
        eventKey: 'e1',
        signals: { relevance: 100, impact: 100, audienceInterest: 100 },
      }),
      makeCandidate({
        contentId: 'low-pinned',
        topic: 'b',
        organization: 'o2',
        eventKey: 'e2',
        signals: { relevance: 30, impact: 30, audienceInterest: 30 },
      }),
      makeCandidate({
        contentId: 'excluded-1',
        topic: 'c',
        organization: 'o3',
        eventKey: 'e3',
        signals: { relevance: 99, impact: 99, audienceInterest: 99 },
      }),
    ];

    const overrides: NewsEditorialOverrideInput[] = [
      {
        contentId: 'low-pinned',
        action: 'PIN_HOME',
        position: 1,
        reason: 'Destaque editorial prioritário.',
        actorUserId: 'admin_1',
        expiresAt: null,
      },
      {
        contentId: 'excluded-1',
        action: 'EXCLUDE',
        position: null,
        reason: 'Aguardando verificação adicional.',
        actorUserId: 'admin_1',
        expiresAt: null,
      },
    ];

    const result = computeNewsSelection(candidates, overrides, DEFAULT_NEWS_SELECTION_CONFIG, now);
    expect(result.items.map((i) => i.contentId)).not.toContain('excluded-1');
    const pinned = result.items.find((i) => i.contentId === 'low-pinned');
    expect(pinned?.homeRank).toBe(1);
    expect(pinned?.pinned).toBe(true);
  });
});

describe('NewsSelectionUseCases (aplicação, falhas, retirada e concorrência)', () => {
  it('mantém última seleção válida quando ocorre falha na atualização e registra falha', async () => {
    const repo = new InMemoryNewsSelectionRepository();
    const revalidations: string[] = [];
    const revalidationPort: WebRevalidationPort = {
      async revalidateContent(input) {
        revalidations.push(`${input.eventType}:${input.slug}`);
      },
    };

    repo.seedCandidates([
      makeCandidate({ contentId: 'n1', topic: 'a', organization: 'o1', eventKey: 'e1' }),
      makeCandidate({ contentId: 'n2', topic: 'b', organization: 'o2', eventKey: 'e2' }),
    ]);

    const useCases = new NewsSelectionUseCases(repo, revalidationPort);
    const first = await useCases.recomputeSelection({ reason: 'initial' });
    expect(first.ok).toBe(true);
    expect(first.snapshot?.version).toBe(1);
    expect(revalidations).toHaveLength(1);

    repo.failNextPublish = true;
    const failed = await useCases.recomputeSelection({ reason: 'scheduled' });
    expect(failed.ok).toBe(false);
    expect(failed.preservedPrevious).toBe(true);
    expect(failed.snapshot?.version).toBe(1);

    const home = await useCases.getPublicHomeNews();
    expect(home.version).toBe(1);
    expect(home.items).toHaveLength(2);

    const status = await useCases.getSelectionStatus();
    expect(status.lastFailure?.errorMessage).toContain('Falha simulada');
  });

  it('remove notícia retirada imediatamente dos dados públicos e invalida cache', async () => {
    const repo = new InMemoryNewsSelectionRepository();
    const revalidations: string[] = [];
    const revalidationPort: WebRevalidationPort = {
      async revalidateContent(input) {
        revalidations.push(`${input.eventType}:${input.slug}`);
      },
    };

    repo.seedCandidates([
      makeCandidate({ contentId: 'n1', topic: 'a', organization: 'o1', eventKey: 'e1' }),
      makeCandidate({ contentId: 'n2', topic: 'b', organization: 'o2', eventKey: 'e2' }),
    ]);

    const useCases = new NewsSelectionUseCases(repo, revalidationPort);
    await useCases.recomputeSelection();

    const withdrawn = await useCases.withdrawContentFromSelection({
      contentId: 'n1',
      actorUserId: 'editor_1',
      reason: 'Retirada por correção factual',
    });
    expect(withdrawn).toBe(true);
    expect(revalidations.some((entry) => entry.startsWith('ContentArchived:'))).toBe(true);

    const home = await useCases.getPublicHomeNews();
    expect(home.items.map((i) => i.contentId)).toEqual(['n2']);

    const selection = await useCases.getPublicNewsSelection();
    expect(selection.items.map((i) => i.contentId)).toEqual(['n2']);
  });

  it('compartilha execução concorrente de recomputeSelection (single-flight)', async () => {
    const repo = new InMemoryNewsSelectionRepository();
    repo.seedCandidates([makeCandidate({ contentId: 'n1' })]);
    const useCases = new NewsSelectionUseCases(repo);

    const [a, b] = await Promise.all([
      useCases.recomputeSelection({ reason: 'manual' }),
      useCases.recomputeSelection({ reason: 'scheduled' }),
    ]);

    expect(a.snapshot?.version).toBe(1);
    expect(b.snapshot?.version).toBe(1);
  });
});
