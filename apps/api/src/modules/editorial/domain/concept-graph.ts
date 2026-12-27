import crypto from 'node:crypto';

export type AtlasEdgeKind = 'PREREQUISITE' | 'RELATED';

export interface ConceptNodePosition {
  readonly x: number;
  readonly y: number;
}

export interface ConceptContextInspector {
  readonly heading: string;
  readonly sourceTitle: string;
  readonly sourceExcerpt: string;
  readonly unanswerableQuestion: string;
  readonly expectedBehavior: string;
}

export interface ConceptRagStep {
  readonly step: number;
  readonly title: string;
  readonly question: string;
  readonly description: string;
}

export interface ConceptGraphNodeRecord {
  readonly id: string;
  readonly revisionId: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly topic: string | null;
  readonly status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  readonly definitionBeginner: string;
  readonly definitionPro: string;
  readonly definitionDev: string;
  readonly exampleMarkdown: string;
  readonly limits: string;
  readonly aliases: readonly string[];
  readonly position: ConceptNodePosition;
  readonly nextGuide: {
    readonly id: string;
    readonly slug: string;
    readonly title: string;
    readonly published: boolean;
  } | null;
  readonly relatedArticles: readonly {
    readonly slug: string;
    readonly title: string;
    readonly published: boolean;
  }[];
  readonly contextInspector?: ConceptContextInspector;
}

export interface ConceptGraphEdgeRecord {
  readonly id: string;
  readonly fromId: string;
  readonly toId: string;
  readonly kind: AtlasEdgeKind;
  readonly label: string | null;
}

export const ATLAS_RAG_PIPELINE_STEPS: readonly ConceptRagStep[] = [
  {
    step: 1,
    title: 'Documentos',
    question: 'Fontes disponíveis',
    description: 'Apenas revisões publicadas e revisadas entram na base consultável do assistente.',
  },
  {
    step: 2,
    title: 'Pergunta',
    question: 'O que quero saber?',
    description: 'A dúvida do usuário define qual evidência precisa ser localizada no material.',
  },
  {
    step: 3,
    title: 'Busca de trechos',
    question: 'Que evidência existe?',
    description:
      'A recuperação textual e por embeddings seleciona os trechos mais relevantes para o contexto.',
  },
  {
    step: 4,
    title: 'Resposta com fonte',
    question: 'O trecho confirma?',
    description:
      'O modelo responde citando a passagem encontrada — ou informa a ausência quando não há evidência.',
  },
] as const;

export function normalizeConceptAlias(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildNormalizedAliases(
  title: string,
  slug: string,
  aliases: readonly string[],
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  for (const raw of [title, slug, slug.replace(/-/g, ' '), ...aliases]) {
    const normalized = normalizeConceptAlias(raw);
    if (normalized.length > 0 && !seen.has(normalized)) {
      seen.add(normalized);
      ordered.push(normalized);
    }
  }

  return ordered;
}

/**
 * Garante par ordenado único para relações complementares (bidirecionais na interface).
 */
export function canonicalizeRelatedPair(a: string, b: string): readonly [string, string] {
  return a <= b ? [a, b] : [b, a];
}

/**
 * Detecta se adicionar a aresta de pré-requisito `fromId -> toId` fecha um ciclo.
 * Verifica se já existe um caminho direcionado de `toId` até `fromId` usando apenas PREREQUISITE.
 * Quando existe ciclo, retorna o caminho de IDs `[toId, ..., fromId, toId]` para diagnóstico.
 */
export function findPrerequisiteCyclePath(
  edges: readonly Pick<ConceptGraphEdgeRecord, 'fromId' | 'toId' | 'kind'>[],
  candidateFromId: string,
  candidateToId: string,
): string[] | null {
  if (candidateFromId === candidateToId) {
    return [candidateFromId, candidateToId];
  }

  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.kind !== 'PREREQUISITE') {
      continue;
    }
    const list = adjacency.get(edge.fromId) ?? [];
    list.push(edge.toId);
    adjacency.set(edge.fromId, list);
  }
  for (const list of adjacency.values()) {
    list.sort();
  }

  const visited = new Set<string>([candidateToId]);
  const parent = new Map<string, string>();
  const queue: string[] = [candidateToId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = adjacency.get(current) ?? [];
    for (const next of neighbors) {
      if (next === candidateFromId) {
        const path: string[] = [candidateFromId];
        let cursor: string | undefined = current;
        while (cursor !== undefined) {
          path.push(cursor);
          cursor = parent.get(cursor);
        }
        path.reverse();
        path.push(candidateToId);
        return path;
      }
      if (!visited.has(next)) {
        visited.add(next);
        parent.set(next, current);
        queue.push(next);
      }
    }
  }

  return null;
}

export interface EdgeValidationErrorResult {
  readonly ok: false;
  readonly statusCode: 400 | 404 | 409;
  readonly code:
    | 'SELF_LOOP_NOT_ALLOWED'
    | 'CONCEPT_NOT_FOUND'
    | 'EDGE_ALREADY_EXISTS'
    | 'PREREQUISITE_CYCLE_DETECTED';
  readonly message: string;
  readonly cyclePath?: string[];
}

export interface EdgeValidationOkResult {
  readonly ok: true;
  readonly normalizedFromId: string;
  readonly normalizedToId: string;
}

export type EdgeValidationResult = EdgeValidationOkResult | EdgeValidationErrorResult;

export function validateConceptEdgeAddition(params: {
  existingNodeIds: ReadonlySet<string>;
  slugById: ReadonlyMap<string, string>;
  existingEdges: readonly Pick<ConceptGraphEdgeRecord, 'fromId' | 'toId' | 'kind'>[];
  fromId: string;
  toId: string;
  kind: AtlasEdgeKind;
}): EdgeValidationResult {
  const { existingNodeIds, slugById, existingEdges, fromId, toId, kind } = params;

  if (fromId === toId) {
    return {
      ok: false,
      statusCode: 400,
      code: 'SELF_LOOP_NOT_ALLOWED',
      message: 'Um conceito não pode apontar para si mesmo.',
    };
  }

  if (!existingNodeIds.has(fromId) || !existingNodeIds.has(toId)) {
    return {
      ok: false,
      statusCode: 404,
      code: 'CONCEPT_NOT_FOUND',
      message: 'Um ou ambos os conceitos informados não existem.',
    };
  }

  if (kind === 'RELATED') {
    const [canonicalFrom, canonicalTo] = canonicalizeRelatedPair(fromId, toId);
    const duplicate = existingEdges.some((edge) => {
      if (edge.kind !== 'RELATED') {
        return false;
      }
      const [eFrom, eTo] = canonicalizeRelatedPair(edge.fromId, edge.toId);
      return eFrom === canonicalFrom && eTo === canonicalTo;
    });

    if (duplicate) {
      return {
        ok: false,
        statusCode: 409,
        code: 'EDGE_ALREADY_EXISTS',
        message: 'A relação complementar entre estes conceitos já existe.',
      };
    }

    return {
      ok: true,
      normalizedFromId: canonicalFrom,
      normalizedToId: canonicalTo,
    };
  }

  const duplicatePrereq = existingEdges.some(
    (edge) => edge.kind === 'PREREQUISITE' && edge.fromId === fromId && edge.toId === toId,
  );
  if (duplicatePrereq) {
    return {
      ok: false,
      statusCode: 409,
      code: 'EDGE_ALREADY_EXISTS',
      message: 'Esta relação de pré-requisito já existe no grafo.',
    };
  }

  const cycleIds = findPrerequisiteCyclePath(existingEdges, fromId, toId);
  if (cycleIds) {
    const cycleSlugs = cycleIds.map((id) => slugById.get(id) ?? id);
    return {
      ok: false,
      statusCode: 409,
      code: 'PREREQUISITE_CYCLE_DETECTED',
      message: `A relação criaria um ciclo de pré-requisitos: ${cycleSlugs.join(' -> ')}.`,
      cyclePath: cycleSlugs,
    };
  }

  return {
    ok: true,
    normalizedFromId: fromId,
    normalizedToId: toId,
  };
}

/**
 * Valida se todos os nós formam um único componente conectado ignorando a direção das arestas.
 */
export function checkUndirectedConnectivity(
  nodeIds: readonly string[],
  edges: readonly Pick<ConceptGraphEdgeRecord, 'fromId' | 'toId'>[],
): {
  readonly connected: boolean;
  readonly componentCount: number;
  readonly unreachableFromFirst: string[];
} {
  if (nodeIds.length <= 1) {
    return { connected: true, componentCount: nodeIds.length, unreachableFromFirst: [] };
  }

  const nodeSet = new Set(nodeIds);
  const undirected = new Map<string, Set<string>>();
  for (const id of nodeIds) {
    undirected.set(id, new Set());
  }

  for (const edge of edges) {
    if (!nodeSet.has(edge.fromId) || !nodeSet.has(edge.toId)) {
      continue;
    }
    undirected.get(edge.fromId)!.add(edge.toId);
    undirected.get(edge.toId)!.add(edge.fromId);
  }

  const visitedGlobal = new Set<string>();
  let componentCount = 0;
  let firstComponent = new Set<string>();

  for (const startId of nodeIds) {
    if (visitedGlobal.has(startId)) {
      continue;
    }
    componentCount += 1;
    const comp = new Set<string>([startId]);
    const queue = [startId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      visitedGlobal.add(current);
      for (const neighbor of undirected.get(current) ?? []) {
        if (!comp.has(neighbor)) {
          comp.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
    if (componentCount === 1) {
      firstComponent = comp;
    }
  }

  const unreachableFromFirst = nodeIds.filter((id) => !firstComponent.has(id));
  return {
    connected: componentCount === 1,
    componentCount,
    unreachableFromFirst,
  };
}

/**
 * Expande vizinhos a partir de um nó central com limite estrito de até 2 saltos.
 */
export function collectNodesWithinDepth(
  centerId: string,
  edges: readonly Pick<ConceptGraphEdgeRecord, 'fromId' | 'toId'>[],
  requestedDepth = 2,
): Set<string> {
  const maxDepth = Math.min(Math.max(Math.trunc(requestedDepth), 1), 2);
  const visited = new Set<string>([centerId]);
  const queue: Array<{ id: string; depth: number }> = [{ id: centerId, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.depth >= maxDepth) {
      continue;
    }

    for (const edge of edges) {
      const neighbor =
        edge.fromId === current.id ? edge.toId : edge.toId === current.id ? edge.fromId : null;
      if (neighbor && !visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push({ id: neighbor, depth: current.depth + 1 });
      }
    }
  }

  return visited;
}

export function computeGraphVersion(
  nodes: readonly Pick<ConceptGraphNodeRecord, 'id' | 'revisionId'>[],
  edges: readonly Pick<ConceptGraphEdgeRecord, 'fromId' | 'toId' | 'kind'>[],
): string {
  const canonicalNodes = [...nodes]
    .map((n) => `${n.id}:${n.revisionId}`)
    .sort()
    .join('|');
  const canonicalEdges = [...edges]
    .map((e) => `${e.fromId}->${e.toId}:${e.kind}`)
    .sort()
    .join('|');
  const hash = crypto
    .createHash('sha256')
    .update(`${canonicalNodes}##${canonicalEdges}`)
    .digest('hex')
    .slice(0, 12);
  return `atlas-v1-${hash}`;
}

export function matchesConceptSearch(
  normalizedAliases: readonly string[],
  rawQuery: string,
): boolean {
  const q = normalizeConceptAlias(rawQuery);
  if (!q) {
    return true;
  }
  return normalizedAliases.some((alias) => alias.includes(q) || q.includes(alias));
}
