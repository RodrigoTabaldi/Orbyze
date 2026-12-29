import crypto from 'node:crypto';
import { ContentKind, ContentStatus, EditorialRevisionState, PrismaClient } from '@prisma/client';
import { PrismaService } from '../src/database/prisma.service.js';
import type { WebRevalidationPort } from '../src/modules/editorial/application/editorial-admin.port.js';
import { NewsSelectionUseCases } from '../src/modules/editorial/application/news-selection.use-cases.js';
import { PrismaNewsSelectionRepository } from '../src/modules/editorial/infrastructure/prisma-news-selection.repository.js';

function resolveTestDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim() || process.env.TEST_DATABASE_URL?.trim();
  if (!url) {
    throw new Error('Defina DATABASE_URL (com sufixo _test) para executar os testes de banco.');
  }
  const dbName = new URL(url).pathname.replace(/^\/+/, '');
  if (!dbName.endsWith('_test') && !dbName.includes('_test_')) {
    throw new Error(`Banco "${dbName}" recusado pela trava de segurança (_test obrigatório).`);
  }
  return url;
}

describe('NewsSelectionUseCases (integração PostgreSQL)', () => {
  const dbUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;
  let prismaService: PrismaService;
  let repository: PrismaNewsSelectionRepository;
  let useCases: NewsSelectionUseCases;
  const revalidations: string[] = [];

  const createdContentIds: string[] = [];
  const createdUserIds: string[] = [];
  const createdTopicIds: string[] = [];

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
    await prisma.$connect();
    prismaService = new PrismaService(dbUrl);
    await prismaService.$connect();
    repository = new PrismaNewsSelectionRepository(prismaService);

    const revalidationPort: WebRevalidationPort = {
      async revalidateContent(input) {
        revalidations.push(`${input.eventType}:${input.slug}`);
      },
    };
    useCases = new NewsSelectionUseCases(repository, revalidationPort, {
      refreshIntervalMinutes: 30,
    });
  });

  afterAll(async () => {
    await prisma.newsSelectionAuditEvent.deleteMany({});
    await prisma.newsSelectionSnapshot.deleteMany({});
    await prisma.newsEditorialOverride.deleteMany({});
    for (const id of createdContentIds) {
      await prisma.articleRevision.deleteMany({ where: { revision: { contentId: id } } });
      await prisma.content
        .update({
          where: { id },
          data: { publishedRevisionId: null, draftRevisionId: null },
        })
        .catch(() => {});
      await prisma.contentRevision.deleteMany({ where: { contentId: id } });
      await prisma.content.deleteMany({ where: { id } });
    }
    if (createdTopicIds.length > 0) {
      await prisma.topic.deleteMany({ where: { id: { in: createdTopicIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prismaService.$disconnect();
    await prisma.$disconnect();
  });

  async function seedArticle(params: {
    slug: string;
    title: string;
    articleType: 'news' | 'analysis' | 'editorial_guide';
    topicId: string;
    status?: ContentStatus;
    organization?: string;
    imageAuthorized?: boolean;
  }): Promise<string> {
    const contentId = `cnt_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
    const revId = `rev_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
    const now = new Date();
    const status = params.status ?? ContentStatus.PUBLISHED;

    await prisma.content.create({
      data: {
        id: contentId,
        kind: ContentKind.ARTICLE,
        slug: params.slug,
        status,
        topicId: params.topicId,
        publishedAt: status === ContentStatus.PUBLISHED ? now : null,
        revisions: {
          create: {
            id: revId,
            number: 1,
            editorialState:
              status === ContentStatus.PUBLISHED
                ? EditorialRevisionState.PUBLISHED
                : EditorialRevisionState.DRAFT,
            title: params.title,
            summary: 'Resumo verificado para teste de seleção de notícias.',
            data: {
              articleType: params.articleType,
              organization: params.organization ?? 'org-teste',
              eventKey: `evt-${params.slug}`,
              imageUrl: '/home/servidores-foto.jpg',
              imageAlt: 'Foto de teste',
              imageAuthorized: params.imageAuthorized ?? false,
            },
            articleDetail: {
              create: {
                bodyMarkdown: 'Conteúdo de teste.',
                authorName: 'Redação Orbyze',
                reviewedAt: now,
                sourcesJson: [
                  {
                    label: params.organization ?? 'Fonte Teste',
                    url: 'https://exemplo.org/fonte',
                    claim: 'Afirmação de teste',
                    publishedAt: now.toISOString(),
                    accessedAt: now.toISOString(),
                    kind: 'primary',
                  },
                ],
              },
            },
          },
        },
      },
    });

    if (status === ContentStatus.PUBLISHED) {
      await prisma.content.update({
        where: { id: contentId },
        data: { publishedRevisionId: revId },
      });
    }

    createdContentIds.push(contentId);
    return contentId;
  }

  it('publica snapshot atômico, exclui análises/guias, aplica override e retira imediatamente', async () => {
    const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8);
    const topicId = `top_${suffix}`;
    await prisma.topic.create({
      data: { id: topicId, slug: `tema-${suffix}`, name: `Tema ${suffix}` },
    });
    createdTopicIds.push(topicId);

    const userId = `usr_${suffix}`;
    await prisma.user.create({
      data: {
        id: userId,
        email: `editor-${suffix}@orbyze.test`,
        name: 'Editor Teste',
      },
    });
    createdUserIds.push(userId);

    const news1 = await seedArticle({
      slug: `noticia-1-${suffix}`,
      title: 'Notícia 1',
      articleType: 'news',
      topicId,
      organization: 'org-1',
      imageAuthorized: true,
    });
    const news2 = await seedArticle({
      slug: `noticia-2-${suffix}`,
      title: 'Notícia 2',
      articleType: 'news',
      topicId,
      organization: 'org-2',
      imageAuthorized: false,
    });
    const analysis1 = await seedArticle({
      slug: `analise-1-${suffix}`,
      title: 'Análise 1',
      articleType: 'analysis',
      topicId,
    });

    const recompute = await useCases.recomputeSelection({
      actorUserId: userId,
      reason: 'db_test_initial',
    });
    expect(recompute.errorMessage).toBeNull();
    expect(recompute.ok).toBe(true);
    expect(recompute.snapshot?.version).toBeGreaterThanOrEqual(1);

    const selection = await useCases.getPublicNewsSelection();
    const selectedIds = selection.items.map((item) => item.contentId);
    expect(selectedIds).toContain(news1);
    expect(selectedIds).toContain(news2);
    expect(selectedIds).not.toContain(analysis1);

    const home = await useCases.getPublicHomeNews();
    expect(home.items.length).toBeLessThanOrEqual(6);
    for (const h of home.items) {
      expect(selectedIds).toContain(h.contentId);
    }

    // Imagem não autorizada não pode vazar
    const n2 = selection.items.find((i) => i.contentId === news2);
    expect(n2?.imageUrl).toBeNull();

    // Fixar news2 na posição 1 da Home
    await useCases.setEditorialOverride({
      contentId: news2,
      action: 'PIN_HOME',
      position: 1,
      reason: 'Fixação de teste na Home',
      actorUserId: userId,
    });
    const homeAfterPin = await useCases.getPublicHomeNews();
    expect(homeAfterPin.items[0]?.contentId).toBe(news2);

    // Retirar news2 imediatamente
    const withdrawn = await useCases.withdrawContentFromSelection({
      contentId: news2,
      actorUserId: userId,
      reason: 'Retirada imediata no teste de banco',
    });
    expect(withdrawn).toBe(true);
    expect(revalidations.some((entry) => entry.startsWith('ContentArchived:'))).toBe(true);

    const homeAfterWithdraw = await useCases.getPublicHomeNews();
    expect(homeAfterWithdraw.items.map((i) => i.contentId)).not.toContain(news2);

    const status = await useCases.getSelectionStatus();
    expect(status.activeSnapshot?.version).toBeGreaterThanOrEqual(2);
    expect(status.recentAuditEvents.length).toBeGreaterThanOrEqual(2);
  });
});
