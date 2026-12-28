import type {
  AtlasEdgeKind,
  ConceptGraphEdgeRecord,
  ConceptGraphNodeRecord,
} from '../domain/concept-graph.js';

export const CONCEPT_GRAPH_READER_TOKEN = Symbol('CONCEPT_GRAPH_READER_TOKEN');
export const CONCEPT_GRAPH_WRITER_TOKEN = Symbol('CONCEPT_GRAPH_WRITER_TOKEN');

export interface PublishedConceptGraphSnapshot {
  readonly nodes: readonly ConceptGraphNodeRecord[];
  readonly edges: readonly ConceptGraphEdgeRecord[];
}

export interface ConceptGraphReader {
  getPublishedGraphSnapshot(): Promise<PublishedConceptGraphSnapshot>;
  findPublishedBySlug(slug: string): Promise<ConceptGraphNodeRecord | null>;
}

export interface AddConceptEdgeCommand {
  readonly fromSlug: string;
  readonly toSlug: string;
  readonly kind: AtlasEdgeKind;
  readonly label?: string | null;
}

export interface AddedConceptEdgeResult {
  readonly id: string;
  readonly fromId: string;
  readonly toId: string;
  readonly fromSlug: string;
  readonly toSlug: string;
  readonly kind: AtlasEdgeKind;
  readonly label: string | null;
  readonly graphVersion: string;
}

export interface ConceptGraphWriter {
  addEdgeSerialized(command: AddConceptEdgeCommand): Promise<AddedConceptEdgeResult>;
}
