import { GetConceptBySlug } from '../src/modules/editorial/application/get-concept-by-slug.use-case.js';
import { GetConceptGraph } from '../src/modules/editorial/application/get-concept-graph.use-case.js';
import { AddConceptEdge } from '../src/modules/editorial/application/add-concept-edge.use-case.js';
import {
  checkUndirectedConnectivity,
  findPrerequisiteCyclePath,
  validateConceptEdgeAddition,
} from '../src/modules/editorial/domain/concept-graph.js';
import {
  InMemoryConceptGraphRepository,
  createDefaultAtlasFixtures,
} from '../src/modules/editorial/infrastructure/in-memory-concept-graph.repository.js';

describe('Orbyze Atlas — Grafo de conceitos e detecção de ciclos (unitário)', () => {
  it('T1: 6 nós e 5 relações formam componente único conectado; RAG tem 2 pré-requisitos e contexto leva ao guia trabalho', async () => {
    const repo = new InMemoryConceptGraphRepository();
    const getGraph = new GetConceptGraph(repo);
    const getBySlug = new GetConceptBySlug(repo);

    const graph = await getGraph.execute({ depth: 2 });
    expect(graph.totalNodes).toBe(6);
    expect(graph.nodes).toHaveLength(6);
    expect(graph.edges).toHaveLength(5);
    expect(graph.connected).toBe(true);

    const connectivity = checkUndirectedConnectivity(
      graph.nodes.map((n) => n.id),
      graph.edges,
    );
    expect(connectivity).toEqual({
      connected: true,
      componentCount: 1,
      unreachableFromFirst: [],
    });

    const ragNode = graph.nodes.find((n) => n.slug === 'rag');
    expect(ragNode?.prerequisiteCount).toBe(2);

    const contextoDetail = await getBySlug.execute('contexto');
    expect(contextoDetail.nextGuide).toEqual({
      slug: 'trabalho',
      title: 'IA no trabalho',
      href: '/academy/trabalho',
      published: true,
    });
    expect(contextoDetail.contextInspector?.heading).toBe('Entender o que o modelo recebeu');
    expect(contextoDetail.relatedArticles.map((a) => a.slug)).toContain(
      'como-conferir-uma-ata-com-ia',
    );
  });

  it('T2: rejeita ciclo rag -> token (caminho token -> contexto -> rag), preserva versão pública e permite relação complementar válida', async () => {
    const repo = new InMemoryConceptGraphRepository();
    const getGraph = new GetConceptGraph(repo);
    const addEdge = new AddConceptEdge(repo);

    const before = await getGraph.execute();

    // Tenta acrescentar rag -> token como PREREQUISITE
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

    const afterRejected = await getGraph.execute();
    expect(afterRejected.graphVersion).toBe(before.graphVersion);
    expect(afterRejected.edges).toHaveLength(5);

    // Associação complementar RELATED válida entre termos existentes não dispara regra de ciclo
    const addedRelated = await addEdge.execute({
      fromSlug: 'rag',
      toSlug: 'token',
      kind: 'RELATED',
      label: 'Relacionado: recuperação cabe no orçamento de tokens',
    });
    expect(addedRelated.kind).toBe('RELATED');
    expect(addedRelated.graphVersion).not.toBe(before.graphVersion);
  });

  it('proíbe auto-laços, oculta nós em rascunho, limita profundidade a 2 saltos e busca por sinônimo', async () => {
    const fixtures = createDefaultAtlasFixtures();
    fixtures.nodes.push({
      id: 'cnt_con_draft',
      revisionId: 'rev_con_draft',
      slug: 'conceito-rascunho',
      title: 'Conceito Rascunho',
      summary: 'Não publicado',
      topic: 'estudos',
      status: 'DRAFT',
      definitionBeginner: 'Rascunho',
      definitionPro: 'Rascunho',
      definitionDev: 'Rascunho',
      exampleMarkdown: 'Rascunho',
      limits: 'Rascunho',
      aliases: [],
      position: { x: 0, y: 0 },
      nextGuide: null,
      relatedArticles: [],
    });
    fixtures.edges.push({
      id: 'edg_to_draft',
      fromId: 'cnt_con_01J0000000000000000000001',
      toId: 'cnt_con_draft',
      kind: 'PREREQUISITE',
      label: 'Oculta',
    });

    const repo = new InMemoryConceptGraphRepository(fixtures);
    const getGraph = new GetConceptGraph(repo);
    const getBySlug = new GetConceptBySlug(repo);

    // Busca por "geração aumentada" encontra "rag"
    const searchRes = await getGraph.execute({ query: 'geração aumentada' });
    expect(searchRes.matchedSlugs).toEqual(['rag']);
    expect(searchRes.nodes.some((n) => n.slug === 'conceito-rascunho')).toBe(false);
    expect(searchRes.edges.some((e) => e.toId === 'cnt_con_draft')).toBe(false);

    // Rascunho retorna 404 no detalhe
    await expect(getBySlug.execute('conceito-rascunho')).rejects.toMatchObject({
      code: 'CONCEPT_NOT_FOUND',
      statusCode: 404,
    });

    // Profundidade 1 a partir de token traz apenas token e contexto
    const depth1 = await getGraph.execute({ focus: 'token', depth: 1 });
    expect(depth1.nodes.map((n) => n.slug).sort()).toEqual(['contexto', 'token']);

    // Profundidade > 2 é rejeitada
    await expect(getGraph.execute({ focus: 'token', depth: 3 })).rejects.toMatchObject({
      code: 'INVALID_QUERY',
      statusCode: 400,
    });

    // Validação direta de auto-laço
    const selfLoop = validateConceptEdgeAddition({
      existingNodeIds: new Set(['a']),
      slugById: new Map([['a', 'alpha']]),
      existingEdges: [],
      fromId: 'a',
      toId: 'a',
      kind: 'PREREQUISITE',
    });
    expect(selfLoop).toMatchObject({
      ok: false,
      statusCode: 400,
      code: 'SELF_LOOP_NOT_ALLOWED',
    });

    const cycle = findPrerequisiteCyclePath(
      [
        { fromId: 'a', toId: 'b', kind: 'PREREQUISITE' },
        { fromId: 'b', toId: 'c', kind: 'PREREQUISITE' },
      ],
      'c',
      'a',
    );
    expect(cycle).toEqual(['a', 'b', 'c', 'a']);
  });
});
