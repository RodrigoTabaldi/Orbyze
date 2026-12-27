import { ApiDomainError } from '../../../common/api-error.js';
import {
  ATLAS_RAG_PIPELINE_STEPS,
  buildNormalizedAliases,
  computeGraphVersion,
  type ConceptContextInspector,
  type ConceptRagStep,
} from '../domain/concept-graph.js';
import type { ConceptGraphReader } from './concept-graph.port.js';

export interface RelatedConceptLink {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly label: string | null;
}

export interface ConceptDetailOutput {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly topic: string | null;
  readonly graphVersion: string;
  readonly definition: string;
  readonly definitionsByLevel: {
    readonly beginner: string;
    readonly pro: string;
    readonly dev: string;
  };
  readonly example: string;
  readonly limits: string;
  readonly aliases: string[];
  readonly normalizedAliases: string[];
  readonly prerequisites: RelatedConceptLink[];
  readonly dependents: RelatedConceptLink[];
  readonly related: RelatedConceptLink[];
  readonly relatedArticles: Array<{
    readonly slug: string;
    readonly title: string;
    readonly href: string;
  }>;
  readonly nextGuide: {
    readonly slug: string;
    readonly title: string;
    readonly href: string;
    readonly published: boolean;
  } | null;
  readonly contextInspector: ConceptContextInspector | null;
  readonly ragPipeline: readonly ConceptRagStep[];
}

export class GetConceptBySlug {
  constructor(private readonly reader: ConceptGraphReader) {}

  async execute(rawSlug: string): Promise<ConceptDetailOutput> {
    const slug = rawSlug.trim().toLowerCase();
    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new ApiDomainError({
        code: 'INVALID_SLUG',
        message: 'Informe um slug de conceito válido.',
        statusCode: 400,
      });
    }

    const snapshot = await this.reader.getPublishedGraphSnapshot();
    const publishedNodes = snapshot.nodes.filter((n) => n.status === 'PUBLISHED');
    const publishedById = new Map(publishedNodes.map((n) => [n.id, n]));
    const target = publishedNodes.find((n) => n.slug === slug);

    if (!target) {
      throw new ApiDomainError({
        code: 'CONCEPT_NOT_FOUND',
        message: 'Conceito não encontrado no Atlas publicado.',
        statusCode: 404,
      });
    }

    const visibleEdges = snapshot.edges.filter(
      (edge) =>
        edge.fromId !== edge.toId &&
        publishedById.has(edge.fromId) &&
        publishedById.has(edge.toId),
    );

    const prerequisites: RelatedConceptLink[] = [];
    const dependents: RelatedConceptLink[] = [];
    const related: RelatedConceptLink[] = [];

    for (const edge of visibleEdges) {
      if (edge.kind === 'PREREQUISITE') {
        if (edge.toId === target.id) {
          const source = publishedById.get(edge.fromId)!;
          prerequisites.push({
            id: source.id,
            slug: source.slug,
            title: source.title,
            label: edge.label,
          });
        } else if (edge.fromId === target.id) {
          const dest = publishedById.get(edge.toId)!;
          dependents.push({
            id: dest.id,
            slug: dest.slug,
            title: dest.title,
            label: edge.label,
          });
        }
      } else if (edge.kind === 'RELATED') {
        if (edge.fromId === target.id || edge.toId === target.id) {
          const otherId = edge.fromId === target.id ? edge.toId : edge.fromId;
          const other = publishedById.get(otherId)!;
          related.push({
            id: other.id,
            slug: other.slug,
            title: other.title,
            label: edge.label,
          });
        }
      }
    }

    const graphVersion = computeGraphVersion(publishedNodes, visibleEdges);
    const normalizedAliases = buildNormalizedAliases(target.title, target.slug, target.aliases);

    return {
      id: target.id,
      slug: target.slug,
      title: target.title,
      summary: target.summary,
      topic: target.topic,
      graphVersion,
      definition: target.definitionBeginner,
      definitionsByLevel: {
        beginner: target.definitionBeginner,
        pro: target.definitionPro,
        dev: target.definitionDev,
      },
      example: target.exampleMarkdown,
      limits: target.limits,
      aliases: [...target.aliases],
      normalizedAliases,
      prerequisites,
      dependents,
      related,
      relatedArticles: target.relatedArticles
        .filter((article) => article.published)
        .map((article) => ({
          slug: article.slug,
          title: article.title,
          href: `/radar/${article.slug}`,
        })),
      nextGuide:
        target.nextGuide && target.nextGuide.published
          ? {
              slug: target.nextGuide.slug,
              title: target.nextGuide.title,
              href: `/academy/${target.nextGuide.slug}`,
              published: true,
            }
          : null,
      contextInspector: target.contextInspector ?? null,
      ragPipeline: ATLAS_RAG_PIPELINE_STEPS,
    };
  }
}
