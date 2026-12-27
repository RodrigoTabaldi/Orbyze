import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConceptEdgeKind, ContentKind, ContentStatus } from '@prisma/client';
import { ApiDomainError } from '../../../common/api-error.js';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  AddConceptEdgeCommand,
  AddedConceptEdgeResult,
  ConceptGraphReader,
  ConceptGraphWriter,
  PublishedConceptGraphSnapshot,
} from '../application/concept-graph.port.js';
import {
  computeGraphVersion,
  validateConceptEdgeAddition,
  type AtlasEdgeKind,
  type ConceptContextInspector,
  type ConceptGraphEdgeRecord,
  type ConceptGraphNodeRecord,
  type ConceptNodePosition,
} from '../domain/concept-graph.js';

/** Lock consultivo exclusivo no PostgreSQL para serializar alterações concorrentes no grafo do Atlas. */
const ATLAS_GRAPH_ADVISORY_LOCK_KEY = 904109;

const FALLBACK_POSITIONS: readonly ConceptNodePosition[] = [
  { x: 60, y: 40 },
  { x: 320, y: 40 },
  { x: 60, y: 200 },
  { x: 320, y: 200 },
  { x: 320, y: 360 },
  { x: 600, y: 280 },
];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function extractStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function extractPosition(value: unknown, fallbackIndex: number): ConceptNodePosition {
  const rec = asRecord(value);
  if (typeof rec.x === 'number' && typeof rec.y === 'number') {
    return { x: rec.x, y: rec.y };
  }
  return FALLBACK_POSITIONS[fallbackIndex % FALLBACK_POSITIONS.length] ?? { x: 100, y: 100 };
}

function extractContextInspector(value: unknown): ConceptContextInspector | undefined {
  const rec = asRecord(value);
  if (
    typeof rec.heading === 'string' &&
    typeof rec.sourceTitle === 'string' &&
    typeof rec.sourceExcerpt === 'string' &&
    typeof rec.unanswerableQuestion === 'string' &&
    typeof rec.expectedBehavior === 'string'
  ) {
    return {
      heading: rec.heading,
      sourceTitle: rec.sourceTitle,
      sourceExcerpt: rec.sourceExcerpt,
      unanswerableQuestion: rec.unanswerableQuestion,
      expectedBehavior: rec.expectedBehavior,
    };
  }
  return undefined;
}

@Injectable()
export class PrismaConceptGraphRepository implements ConceptGraphReader, ConceptGraphWriter {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getPublishedGraphSnapshot(): Promise<PublishedConceptGraphSnapshot> {
    const [conceptRows, edgeRows, publishedArticles] = await Promise.all([
      this.prisma.content.findMany({
        where: {
          kind: ContentKind.CONCEPT,
          status: ContentStatus.PUBLISHED,
          publishedRevisionId: { not: null },
        },
        orderBy: [{ slug: 'asc' }],
        select: {
          id: true,
          slug: true,
          status: true,
          topic: { select: { slug: true } },
          publishedRevision: {
            select: {
              id: true,
              title: true,
              summary: true,
              data: true,
              conceptDetail: {
                select: {
                  definitionBeginner: true,
                  definitionPro: true,
                  definitionDev: true,
                  exampleMarkdown: true,
                  nextGuide: {
                    select: {
                      id: true,
                      slug: true,
                      status: true,
                      publishedRevision: { select: { title: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.conceptEdge.findMany({
        where: {
          kind: { in: [ConceptEdgeKind.PREREQUISITE, ConceptEdgeKind.RELATED] },
        },
        orderBy: [{ id: 'asc' }],
        select: {
          id: true,
          fromId: true,
          toId: true,
          kind: true,
          label: true,
        },
      }),
      this.prisma.content.findMany({
        where: {
          kind: ContentKind.ARTICLE,
          status: ContentStatus.PUBLISHED,
          publishedRevisionId: { not: null },
        },
        select: {
          slug: true,
          publishedRevision: { select: { title: true } },
        },
      }),
    ]);

    const articleTitleBySlug = new Map(
      publishedArticles
        .filter((a) => a.publishedRevision !== null)
        .map((a) => [a.slug, a.publishedRevision!.title]),
    );

    const nodes: ConceptGraphNodeRecord[] = [];
    conceptRows.forEach((row, index) => {
      const rev = row.publishedRevision;
      const detail = rev?.conceptDetail;
      if (!rev || !detail) {
        return;
      }

      const data = asRecord(rev.data);
      const limits =
        typeof data.limits === 'string' && data.limits.trim().length > 0
          ? data.limits
          : 'Exige conferência na fonte original para validar sua aplicação prática.';
      const aliases = extractStringArray(data.aliases);
      const relatedSlugs = extractStringArray(data.relatedArticleSlugs);
      const position = extractPosition(data.position, index);
      const contextInspector = extractContextInspector(data.contextInspector);

      const relatedArticles = relatedSlugs
        .filter((slug) => articleTitleBySlug.has(slug))
        .map((slug) => ({
          slug,
          title: articleTitleBySlug.get(slug)!,
          published: true,
        }));

      const guide = detail.nextGuide;
      nodes.push({
        id: row.id,
        revisionId: rev.id,
        slug: row.slug,
        title: rev.title,
        summary: rev.summary ?? detail.definitionBeginner,
        topic: row.topic?.slug ?? null,
        status: row.status,
        definitionBeginner: detail.definitionBeginner,
        definitionPro: detail.definitionPro,
        definitionDev: detail.definitionDev,
        exampleMarkdown: detail.exampleMarkdown,
        limits,
        aliases,
        position,
        nextGuide: guide
          ? {
              id: guide.id,
              slug: guide.slug,
              title: guide.publishedRevision?.title ?? guide.slug,
              published: guide.status === ContentStatus.PUBLISHED,
            }
          : null,
        relatedArticles,
        contextInspector,
      });
    });

    const edges: ConceptGraphEdgeRecord[] = edgeRows.map((edge) => ({
      id: edge.id,
      fromId: edge.fromId,
      toId: edge.toId,
      kind: edge.kind as AtlasEdgeKind,
      label: edge.label,
    }));

    return { nodes, edges };
  }

  async findPublishedBySlug(slug: string): Promise<ConceptGraphNodeRecord | null> {
    const snapshot = await this.getPublishedGraphSnapshot();
    return snapshot.nodes.find((n) => n.slug === slug) ?? null;
  }

  async addEdgeSerialized(command: AddConceptEdgeCommand): Promise<AddedConceptEdgeResult> {
    return this.prisma.$transaction(async (tx) => {
      // Serializa gravações simultâneas no grafo de conceitos até o commit/rollback.
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${ATLAS_GRAPH_ADVISORY_LOCK_KEY})`);

      const [allConcepts, allEdges] = await Promise.all([
        tx.content.findMany({
          where: { kind: ContentKind.CONCEPT },
          select: {
            id: true,
            slug: true,
            status: true,
            publishedRevisionId: true,
          },
        }),
        tx.conceptEdge.findMany({
          where: {
            kind: { in: [ConceptEdgeKind.PREREQUISITE, ConceptEdgeKind.RELATED] },
          },
          select: {
            id: true,
            fromId: true,
            toId: true,
            kind: true,
          },
        }),
      ]);

      const fromConcept = allConcepts.find((c) => c.slug === command.fromSlug);
      const toConcept = allConcepts.find((c) => c.slug === command.toSlug);
      if (!fromConcept || !toConcept) {
        throw new ApiDomainError({
          code: 'CONCEPT_NOT_FOUND',
          message: 'Um ou ambos os conceitos informados não existem.',
          statusCode: 404,
        });
      }

      const existingNodeIds = new Set(allConcepts.map((c) => c.id));
      const slugById = new Map(allConcepts.map((c) => [c.id, c.slug]));

      const validation = validateConceptEdgeAddition({
        existingNodeIds,
        slugById,
        existingEdges: allEdges.map((e) => ({
          fromId: e.fromId,
          toId: e.toId,
          kind: e.kind as AtlasEdgeKind,
        })),
        fromId: fromConcept.id,
        toId: toConcept.id,
        kind: command.kind,
      });

      if (!validation.ok) {
        throw new ApiDomainError({
          code: validation.code,
          message: validation.message,
          statusCode: validation.statusCode,
          cyclePath: validation.cyclePath,
        });
      }

      const newId = `edg_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
      const created = await tx.conceptEdge.create({
        data: {
          id: newId,
          fromId: validation.normalizedFromId,
          toId: validation.normalizedToId,
          kind:
            command.kind === 'PREREQUISITE'
              ? ConceptEdgeKind.PREREQUISITE
              : ConceptEdgeKind.RELATED,
          label: command.label ?? null,
        },
      });

      const publishedNodes = allConcepts
        .filter((c) => c.status === ContentStatus.PUBLISHED && c.publishedRevisionId !== null)
        .map((c) => ({ id: c.id, revisionId: c.publishedRevisionId! }));
      const publishedIdSet = new Set(publishedNodes.map((n) => n.id));
      const nextVisibleEdges = [
        ...allEdges.map((e) => ({
          fromId: e.fromId,
          toId: e.toId,
          kind: e.kind as AtlasEdgeKind,
        })),
        {
          fromId: created.fromId,
          toId: created.toId,
          kind: command.kind,
        },
      ].filter((e) => publishedIdSet.has(e.fromId) && publishedIdSet.has(e.toId));

      const graphVersion = computeGraphVersion(publishedNodes, nextVisibleEdges);

      return {
        id: created.id,
        fromId: created.fromId,
        toId: created.toId,
        fromSlug: slugById.get(created.fromId) ?? command.fromSlug,
        toSlug: slugById.get(created.toId) ?? command.toSlug,
        kind: command.kind,
        label: created.label,
        graphVersion,
      };
    });
  }
}
