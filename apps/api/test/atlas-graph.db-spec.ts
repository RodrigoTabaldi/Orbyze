import { PrismaClient } from '@prisma/client';
import { runDemoSeed } from '../prisma/seed.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { GetConceptBySlug } from '../src/modules/editorial/application/get-concept-by-slug.use-case.js';
import { GetConceptGraph } from '../src/modules/editorial/application/get-concept-graph.use-case.js';
import { AddConceptEdge } from '../src/modules/editorial/application/add-concept-edge.use-case.js';
import { PrismaConceptGraphRepository } from '../src/modules/editorial/infrastructure/prisma-concept-graph.repository.js';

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

describe('Etapa 09 — Orbyze Atlas no PostgreSQL (PrismaConceptGraphRepository)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaService;
  let repo: PrismaConceptGraphRepository;

  beforeAll(async () => {
    prisma = new PrismaService(databaseUrl);
    await prisma.$connect();
    repo = new PrismaConceptGraphRepository(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        "reports", "comments", "user_progress", "favorites", "attempts",
        "content_embeddings", "tool_revisions", "guide_exercises",
        "exercise_answer_keys", "exercise_revisions", "lessons", "guide_revisions",
        "concept_edges", "concept_revisions", "article_revisions",
        "contents", "content_revisions", "topics", "visitor_imports",
        "actors", "verifications", "accounts", "sessions", "users"
      RESTART IDENTITY CASCADE;
    `);
    await runDemoSeed(prisma as unknown as PrismaClient, { nodeEnv: 'test' });
  });

  it('T1 + T2 em PostgreSQL real: 6 nós conectados, RAG com 2 pré-requisitos, contexto -> trabalho, ciclo rag -> token rejeitado (409) e RELATED permitido', async () => {
    const getGraph = new GetConceptGraph(repo);
    const getBySlug = new GetConceptBySlug(repo);
    const addEdge = new AddConceptEdge(repo);

    const graph = await getGraph.execute({ depth: 2 });
    expect(graph.totalNodes).toBe(6);
    expect(graph.edges).toHaveLength(5);
    expect(graph.connected).toBe(true);

    const ragNode = graph.nodes.find((n) => n.slug === 'rag');
    expect(ragNode?.prerequisiteCount).toBe(2);

    const contexto = await getBySlug.execute('contexto');
    expect(contexto.nextGuide?.slug).toBe('trabalho');
    expect(contexto.relatedArticles.map((a) => a.slug)).toContain('como-conferir-uma-ata-com-ia');

    // T2: tenta criar ciclo rag -> token
    await expect(
      addEdge.execute({
        fromSlug: 'rag',
        toSlug: 'token',
        kind: 'PREREQUISITE',
      }),
    ).rejects.toMatchObject({
      code: 'PREREQUISITE_CYCLE_DETECTED',
      statusCode: 409,
      cyclePath: ['token', 'contexto', 'rag', 'token'],
    });

    const afterCycle = await getGraph.execute();
    expect(afterCycle.graphVersion).toBe(graph.graphVersion);
    expect(afterCycle.edges).toHaveLength(5);

    // Associação complementar RELATED simultânea (testa lock serializado no banco)
    const [first, second] = await Promise.allSettled([
      addEdge.execute({
        fromSlug: 'rag',
        toSlug: 'token',
        kind: 'RELATED',
        label: 'Relacionado em paralelo',
      }),
      addEdge.execute({
        fromSlug: 'token',
        toSlug: 'rag',
        kind: 'RELATED',
        label: 'Relacionado em paralelo duplicado',
      }),
    ]);

    const fulfilled = [first, second].filter((r) => r.status === 'fulfilled');
    const rejected = [first, second].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
  });
});
