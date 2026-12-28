import { ContentKind, ContentStatus, PrismaClient } from '@prisma/client';
import { runDemoSeed } from '../prisma/seed.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { SearchPublishedContent } from '../src/modules/editorial/application/search-published-content.use-case.js';
import {
  buildSearchAliasesText,
  normalizeSearchText,
} from '../src/modules/editorial/domain/search-normalization.js';
import { PrismaUnifiedSearchReader } from '../src/modules/editorial/infrastructure/prisma-unified-search.reader.js';
import { upsertSearchProjectionFromContent } from '../src/modules/editorial/infrastructure/search-projection-writer.js';

function resolveTestDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim() || process.env.TEST_DATABASE_URL?.trim();
  if (!url) {
    throw new Error('Defina DATABASE_URL (com sufixo _test) para executar os testes de banco.');
  }
  const dbName = new URL(url).pathname.replace(/^\/+/, '');
  if (!dbName.endsWith('_test') && !dbName.includes('_test_')) {
    throw new Error(`Banco "${dbName}" não possui sufixo _test.`);
  }
  return url;
}

async function rebuildAllSeededSearchProjections(prisma: PrismaService): Promise<void> {
  const contents = await prisma.content.findMany({
    where: {
      kind: { in: [ContentKind.ARTICLE, ContentKind.CONCEPT, ContentKind.GUIDE, ContentKind.TOOL] },
      status: ContentStatus.PUBLISHED,
      publishedRevisionId: { not: null },
    },
    include: {
      topic: { select: { slug: true } },
      publishedRevision: {
        include: {
          articleDetail: { select: { bodyMarkdown: true } },
          conceptDetail: {
            select: { definitionBeginner: true, definitionPro: true, exampleMarkdown: true },
          },
          guideDetail: { select: { objective: true, deliverable: true } },
          exerciseDetail: { select: { promptMarkdown: true } },
          toolDetail: { select: { vendor: true, pricingModel: true } },
        },
      },
    },
  });

  for (const content of contents) {
    await upsertSearchProjectionFromContent(prisma, content, null, { force: true });
  }
}

describe('Etapa 15 — Busca unificada no PostgreSQL (T1 + T3)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaService;
  let searchUseCase: SearchPublishedContent;

  beforeAll(async () => {
    prisma = new PrismaService(databaseUrl);
    await prisma.$connect();
    searchUseCase = new SearchPublishedContent(new PrismaUnifiedSearchReader(prisma));
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        "search_projections", "editorial_event_deliveries", "editorial_events",
        "reports", "comments", "user_progress", "favorites", "attempts",
        "content_embeddings", "tool_revisions", "guide_exercises",
        "exercise_answer_keys", "exercise_revisions", "lessons", "guide_revisions",
        "concept_edges", "concept_revisions", "article_revisions",
        "contents", "content_revisions", "topics", "visitor_imports",
        "actors", "verifications", "accounts", "sessions", "users"
      RESTART IDENTITY CASCADE;
    `);
    await runDemoSeed(prisma as unknown as PrismaClient, { nodeEnv: 'test' });
    await rebuildAllSeededSearchProjections(prisma);
  });

  it('T1: título exato supera menção em resumo, acento normalizado (reunião/reuniao), rascunho oculto e arquivamento imediato mesmo com indexador pausado', async () => {
    // 1. Consulta por RAG: conceito RAG aparece no topo antes de menções em corpo/resumo
    const ragResults = await searchUseCase.execute({ q: 'RAG' });
    expect(ragResults.items.length).toBeGreaterThanOrEqual(1);
    expect(ragResults.items[0]?.slug).toBe('rag');
    expect(ragResults.items[0]?.kind).toBe('concept');
    expect(ragResults.items[0]?.exactMatch).toBe(true);

    // 2. Normalização de acentos: reunião == reuniao
    const accented = await searchUseCase.execute({ q: 'reunião' });
    const unaccented = await searchUseCase.execute({ q: 'reuniao' });
    expect(unaccented.items.length).toBeGreaterThan(0);
    expect(accented.items.map((i) => i.id)).toEqual(unaccented.items.map((i) => i.id));

    // 3. Criar conteúdo publicado com termo único e rascunho com o mesmo termo
    const publishedExact = await prisma.content.create({
      data: {
        id: 'cnt_t1_exact',
        kind: ContentKind.ARTICLE,
        slug: 'orquestracao-exata',
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date('2026-12-27T12:00:00Z'),
      },
    });
    const revExact = await prisma.contentRevision.create({
      data: {
        id: 'rev_t1_exact',
        contentId: publishedExact.id,
        number: 1,
        title: 'Protocolo Orbyze',
        summary: 'Artigo com título exato.',
        articleDetail: {
          create: {
            bodyMarkdown: 'Conteúdo completo.',
            sourcesJson: [],
            readingMinutes: 2,
            authorName: 'Equipe Orbyze',
          },
        },
      },
    });
    await prisma.content.update({
      where: { id: publishedExact.id },
      data: { publishedRevisionId: revExact.id },
    });

    const publishedSummaryOnly = await prisma.content.create({
      data: {
        id: 'cnt_t1_summary',
        kind: ContentKind.ARTICLE,
        slug: 'mencao-secundaria',
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date('2026-12-27T13:00:00Z'),
      },
    });
    const revSummary = await prisma.contentRevision.create({
      data: {
        id: 'rev_t1_summary',
        contentId: publishedSummaryOnly.id,
        number: 1,
        title: 'Guia de checagem factual',
        summary: 'Menciona Protocolo Orbyze apenas no resumo.',
        articleDetail: {
          create: {
            bodyMarkdown: 'Texto de apoio.',
            sourcesJson: [],
            readingMinutes: 3,
            authorName: 'Equipe Orbyze',
          },
        },
      },
    });
    await prisma.content.update({
      where: { id: publishedSummaryOnly.id },
      data: { publishedRevisionId: revSummary.id },
    });

    const draftItem = await prisma.content.create({
      data: {
        id: 'cnt_t1_draft',
        kind: ContentKind.ARTICLE,
        slug: 'rascunho-protocolo',
        status: ContentStatus.DRAFT,
      },
    });
    await prisma.contentRevision.create({
      data: {
        id: 'rev_t1_draft',
        contentId: draftItem.id,
        number: 1,
        title: 'Protocolo Orbyze Rascunho',
        summary: 'Não deve aparecer.',
      },
    });

    await rebuildAllSeededSearchProjections(prisma);

    const t1Res = await searchUseCase.execute({ q: 'Protocolo Orbyze' });
    expect(t1Res.items.map((i) => i.slug)).toEqual(['orquestracao-exata', 'mencao-secundaria']);
    expect(t1Res.items.some((i) => i.slug === 'rascunho-protocolo')).toBe(false);

    // 4. Arquivar conteúdo diretamente no banco SEM atualizar search_projections (simulando indexador pausado)
    await prisma.content.update({
      where: { id: publishedExact.id },
      data: { status: ContentStatus.ARCHIVED },
    });

    const afterArchiveRes = await searchUseCase.execute({ q: 'Protocolo Orbyze' });
    expect(afterArchiveRes.items.map((i) => i.slug)).toEqual(['mencao-secundaria']);
  });

  it('T3: consulta com 10.000 linhas sintéticas usa índice GIN em search_vector no plano EXPLAIN ANALYZE', async () => {
    const batchSize = 10000;
    const targetTerm = 'sinteticogintermo';

    // Inserção em lote de 10.000 conteúdos + projeções para validar escala e uso de GIN
    await prisma.$executeRawUnsafe(`
      INSERT INTO "contents" ("id", "kind", "slug", "status", "published_at", "updated_at")
      SELECT
        'cnt_syn_' || g::text,
        'ARTICLE'::"ContentKind",
        'sintetico-' || g::text,
        'PUBLISHED'::"ContentStatus",
        NOW() - (g || ' seconds')::interval,
        NOW()
      FROM generate_series(1, ${batchSize}) AS g;
    `);

    const targetNorm = normalizeSearchText(`Artigo ${targetTerm}`);
    const targetAliases = buildSearchAliasesText({
      slug: 'sintetico-alvo',
      title: `Artigo ${targetTerm}`,
      summary: 'Linha alvo para teste GIN',
    });

    await prisma.$executeRawUnsafe(`
      INSERT INTO "search_projections" (
        "content_id", "kind", "slug", "revision_id", "revision_number",
        "title", "normalized_title", "aliases_text", "summary", "body_text",
        "url", "search_vector", "status", "published_at", "updated_at"
      )
      SELECT
        'cnt_syn_' || g::text,
        'ARTICLE'::"ContentKind",
        'sintetico-' || g::text,
        'rev_syn_' || g::text,
        1,
        CASE WHEN g <= 5 THEN 'Artigo ${targetTerm} ' || g::text ELSE 'Conteudo de referencia numero ' || g::text END,
        CASE WHEN g <= 5 THEN '${targetNorm} ' || g::text ELSE 'conteudo de referencia numero ' || g::text END,
        CASE WHEN g <= 5 THEN '${targetAliases}' ELSE 'referencia geral' END,
        'Resumo sintetico ' || g::text,
        'Corpo de texto para benchmark com dez mil linhas de teste ' || g::text,
        '/radar/sintetico-' || g::text,
        CASE WHEN g <= 5 THEN
          setweight(to_tsvector('simple', '${targetNorm} ' || g::text), 'A') ||
          setweight(to_tsvector('simple', '${targetAliases}'), 'A') ||
          setweight(to_tsvector('simple', 'resumo sintetico'), 'B')
        ELSE
          setweight(to_tsvector('simple', 'conteudo de referencia numero ' || g::text), 'A') ||
          setweight(to_tsvector('simple', 'corpo de texto benchmark dez mil linhas ' || g::text), 'B')
        END,
        'PUBLISHED'::"ContentStatus",
        NOW() - (g || ' seconds')::interval,
        NOW()
      FROM generate_series(1, ${batchSize}) AS g;
    `);

    await prisma.$executeRawUnsafe('VACUUM ANALYZE "search_projections";');
    await prisma.$executeRawUnsafe('ANALYZE "contents";');

    const explainRows = await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL enable_seqscan = off;');
      return tx.$queryRawUnsafe<Array<{ 'QUERY PLAN': unknown[] }>>(`
        EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
        SELECT sp."content_id", sp."title"
        FROM "search_projections" sp
        INNER JOIN "contents" c ON c."id" = sp."content_id"
        WHERE sp."search_vector" @@ plainto_tsquery('simple', '${targetTerm}')
          AND sp."status" = 'PUBLISHED'::"ContentStatus"
          AND c."status" = 'PUBLISHED'::"ContentStatus"
        ORDER BY sp."published_at" DESC
        LIMIT 20;
      `);
    });

    const planJson = JSON.stringify(explainRows[0]?.['QUERY PLAN'] ?? []);
    const planRoot = (explainRows[0]?.['QUERY PLAN']?.[0] ?? {}) as {
      'Execution Time'?: number;
      Plan?: { 'Actual Rows'?: number };
    };

    expect(planJson).toContain('search_projections_search_vector_gin_idx');
    expect(Number(planRoot['Execution Time'] ?? 9999)).toBeLessThan(100);
    console.info(
      `[T3 EXPLAIN ANALYZE] rows=${planRoot.Plan?.['Actual Rows'] ?? 'n/a'}, executionTimeMs=${planRoot['Execution Time'] ?? 'n/a'}, usesGin=true`,
    );

    const searchRes = await searchUseCase.execute({ q: targetTerm });
    expect(searchRes.items).toHaveLength(5);
  });
});
