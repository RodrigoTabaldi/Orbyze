import { ApiDomainError } from '../../../common/api-error.js';
import {
  buildNormalizedAliases,
  checkUndirectedConnectivity,
  collectNodesWithinDepth,
  computeGraphVersion,
  matchesConceptSearch,
  type AtlasEdgeKind,
  type ConceptNodePosition,
} from '../domain/concept-graph.js';
import type { ConceptGraphReader } from './concept-graph.port.js';

export interface GetConceptGraphInput {
  readonly focus?: string | null;
  readonly depth?: number | null;
  readonly query?: string | null;
}

export interface ConceptGraphNodeSummary {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly topic: string | null;
  readonly aliases: string[];
  readonly normalizedAliases: string[];
  readonly position: ConceptNodePosition;
  readonly prerequisiteCount: number;
  readonly nextGuideSlug: string | null;
  readonly hasPublishedGuide: boolean;
}

export interface ConceptGraphEdgeSummary {
  readonly id: string;
  readonly fromId: string;
  readonly toId: string;
  readonly fromSlug: string;
  readonly toSlug: string;
  readonly kind: AtlasEdgeKind;
  readonly label: string | null;
}

export interface GetConceptGraphOutput {
  readonly graphVersion: string;
  readonly connected: boolean;
  readonly totalNodes: number;
  readonly matchedSlugs: string[];
  readonly nodes: ConceptGraphNodeSummary[];
  readonly edges: ConceptGraphEdgeSummary[];
}

export class GetConceptGraph {
  constructor(private readonly reader: ConceptGraphReader) {}

  async execute(input: GetConceptGraphInput = {}): Promise<GetConceptGraphOutput> {
    const requestedDepth = input.depth ?? 2;
    if (!Number.isInteger(requestedDepth) || requestedDepth < 1 || requestedDepth > 2) {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'A profundidade de expansão deve ser 1 ou 2 saltos.',
        statusCode: 400,
        details: [{ field: 'depth', message: 'Use 1 ou 2.' }],
      });
    }

    const snapshot = await this.reader.getPublishedGraphSnapshot();

    // Apenas nós publicados entram na visão pública.
    const publishedNodes = snapshot.nodes.filter((node) => node.status === 'PUBLISHED');
    const publishedById = new Map(publishedNodes.map((node) => [node.id, node]));
    const publishedBySlug = new Map(publishedNodes.map((node) => [node.slug, node]));

    // Apenas arestas com ambas as pontas publicadas e sem self-loop.
    const visibleEdges = snapshot.edges.filter(
      (edge) =>
        edge.fromId !== edge.toId &&
        publishedById.has(edge.fromId) &&
        publishedById.has(edge.toId),
    );

    const graphVersion = computeGraphVersion(publishedNodes, visibleEdges);
    const connectivity = checkUndirectedConnectivity(
      publishedNodes.map((n) => n.id),
      visibleEdges,
    );

    let scopedIds: Set<string> | null = null;
    const focusSlug = input.focus?.trim().toLowerCase() || null;
    if (focusSlug) {
      const center = publishedBySlug.get(focusSlug);
      if (!center) {
        throw new ApiDomainError({
          code: 'CONCEPT_NOT_FOUND',
          message: 'Conceito de foco não encontrado no Atlas publicado.',
          statusCode: 404,
        });
      }
      scopedIds = collectNodesWithinDepth(center.id, visibleEdges, requestedDepth);
    }

    const scopedNodes = scopedIds
      ? publishedNodes.filter((n) => scopedIds.has(n.id))
      : publishedNodes;
    const scopedNodeIdSet = new Set(scopedNodes.map((n) => n.id));
    const scopedEdges = visibleEdges.filter(
      (edge) => scopedNodeIdSet.has(edge.fromId) && scopedNodeIdSet.has(edge.toId),
    );

    const prerequisiteCountById = new Map<string, number>();
    for (const edge of visibleEdges) {
      if (edge.kind === 'PREREQUISITE') {
        prerequisiteCountById.set(edge.toId, (prerequisiteCountById.get(edge.toId) ?? 0) + 1);
      }
    }

    const summaries: ConceptGraphNodeSummary[] = scopedNodes.map((node) => {
      const normalizedAliases = buildNormalizedAliases(node.title, node.slug, node.aliases);
      return {
        id: node.id,
        slug: node.slug,
        title: node.title,
        summary: node.summary,
        topic: node.topic,
        aliases: [...node.aliases],
        normalizedAliases,
        position: node.position,
        prerequisiteCount: prerequisiteCountById.get(node.id) ?? 0,
        nextGuideSlug: node.nextGuide?.published ? node.nextGuide.slug : null,
        hasPublishedGuide: Boolean(node.nextGuide?.published),
      };
    });

    const rawQuery = input.query?.trim() ?? '';
    const matchedSlugs = rawQuery
      ? summaries
          .filter((node) => matchesConceptSearch(node.normalizedAliases, rawQuery))
          .map((node) => node.slug)
      : summaries.map((node) => node.slug);

    const edgeSummaries: ConceptGraphEdgeSummary[] = scopedEdges.map((edge) => ({
      id: edge.id,
      fromId: edge.fromId,
      toId: edge.toId,
      fromSlug: publishedById.get(edge.fromId)!.slug,
      toSlug: publishedById.get(edge.toId)!.slug,
      kind: edge.kind,
      label: edge.label,
    }));

    return {
      graphVersion,
      connected: connectivity.connected,
      totalNodes: publishedNodes.length,
      matchedSlugs,
      nodes: summaries,
      edges: edgeSummaries,
    };
  }
}
