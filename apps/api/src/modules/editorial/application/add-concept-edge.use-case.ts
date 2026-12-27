import { ApiDomainError } from '../../../common/api-error.js';
import type { AtlasEdgeKind } from '../domain/concept-graph.js';
import type {
  AddedConceptEdgeResult,
  ConceptGraphWriter,
} from './concept-graph.port.js';

export interface AddConceptEdgeInput {
  readonly fromSlug: unknown;
  readonly toSlug: unknown;
  readonly kind: unknown;
  readonly label?: unknown;
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class AddConceptEdge {
  constructor(private readonly writer: ConceptGraphWriter) {}

  async execute(input: AddConceptEdgeInput): Promise<AddedConceptEdgeResult> {
    const fromSlug = typeof input.fromSlug === 'string' ? input.fromSlug.trim().toLowerCase() : '';
    const toSlug = typeof input.toSlug === 'string' ? input.toSlug.trim().toLowerCase() : '';
    const kind =
      input.kind === 'PREREQUISITE' || input.kind === 'RELATED'
        ? (input.kind as AtlasEdgeKind)
        : null;
    const label =
      typeof input.label === 'string' && input.label.trim().length > 0
        ? input.label.trim().slice(0, 160)
        : null;

    const details: Array<{ field: string; message: string }> = [];
    if (!SLUG_PATTERN.test(fromSlug)) {
      details.push({ field: 'fromSlug', message: 'Informe um slug de origem válido.' });
    }
    if (!SLUG_PATTERN.test(toSlug)) {
      details.push({ field: 'toSlug', message: 'Informe um slug de destino válido.' });
    }
    if (!kind) {
      details.push({ field: 'kind', message: 'Use PREREQUISITE ou RELATED.' });
    }

    if (details.length > 0) {
      throw new ApiDomainError({
        code: 'INVALID_EDGE_INPUT',
        message: 'Dados inválidos para criar relação entre conceitos.',
        statusCode: 400,
        details,
      });
    }

    return this.writer.addEdgeSerialized({
      fromSlug,
      toSlug,
      kind: kind!,
      label,
    });
  }
}
