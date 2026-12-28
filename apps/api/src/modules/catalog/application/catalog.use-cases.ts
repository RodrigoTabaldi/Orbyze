import { ApiDomainError } from '../../../common/api-error.js';
import {
  estimateApiMonthlyCost,
  EstimatorValidationError,
  type EstimateApiCostInput,
  type EstimateApiCostResult,
} from '../domain/cost-estimator.js';
import {
  normalizeTaskMatches,
  TOOL_COMPARISON_CRITERIA,
  type ToolComparisonCriterion,
  type ToolDetailEntity,
  type ToolSummaryEntity,
} from '../domain/tool.entity.js';
import type { ToolCatalogReader } from './tool-catalog-reader.port.js';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface ListToolsQueryInput {
  readonly task?: string | null;
  readonly inputLanguage?: string | null;
  readonly interfaceLanguage?: string | null;
  readonly free?: boolean | null;
  readonly hasApi?: boolean | null;
  readonly q?: string | null;
}

export interface CompareToolsResult {
  readonly requestedSlugs: readonly string[];
  readonly items: readonly ToolDetailEntity[];
  readonly unavailableSlugs: readonly string[];
  readonly criteria: readonly ToolComparisonCriterion[];
  readonly editorialOriginNote: string;
}

export class ListPublishedTools {
  constructor(private readonly reader: ToolCatalogReader) {}

  async execute(filters: ListToolsQueryInput = {}): Promise<ToolSummaryEntity[]> {
    const all = await this.reader.listAllPublished();

    const task = filters.task?.trim().toLowerCase() || null;
    const inputLang = filters.inputLanguage?.trim().toLowerCase() || null;
    const interfaceLang = filters.interfaceLanguage?.trim().toLowerCase() || null;
    const queryText = filters.q?.trim().toLowerCase() || null;

    return all.filter((tool) => {
      if (task && !normalizeTaskMatches(tool.tasks, task)) {
        return false;
      }

      if (inputLang === 'pt' || inputLang === 'pt-br') {
        if (tool.inputPortuguese !== 'yes') {
          return false;
        }
      }

      if (interfaceLang === 'pt' || interfaceLang === 'pt-br') {
        if (tool.interfacePortuguese !== 'yes') {
          return false;
        }
      }

      // free=true exige plano gratuito confirmado ('yes'), excluindo 'no' e 'unknown'
      if (filters.free === true && tool.freeTier !== 'yes') {
        return false;
      }
      if (filters.free === false && tool.freeTier !== 'no') {
        return false;
      }

      if (filters.hasApi === true && tool.apiAvailable !== 'yes') {
        return false;
      }
      if (filters.hasApi === false && tool.apiAvailable !== 'no') {
        return false;
      }

      if (queryText) {
        const haystack = [
          tool.name,
          tool.slug,
          tool.vendor,
          tool.summary ?? '',
          ...tool.tasks,
          ...tool.useCases,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(queryText)) {
          return false;
        }
      }

      return true;
    });
  }
}

export class GetPublishedToolBySlug {
  constructor(private readonly reader: ToolCatalogReader) {}

  async execute(slug: string): Promise<ToolDetailEntity> {
    const normalized = slug.trim().toLowerCase();
    if (!normalized || !SLUG_PATTERN.test(normalized)) {
      throw new ApiDomainError({
        code: 'TOOL_NOT_FOUND',
        message: 'Ferramenta não encontrada.',
        statusCode: 404,
      });
    }

    const tool = await this.reader.findPublishedBySlug(normalized);
    if (!tool) {
      throw new ApiDomainError({
        code: 'TOOL_NOT_FOUND',
        message: 'Ferramenta não encontrada ou indisponível.',
        statusCode: 404,
      });
    }
    return tool;
  }
}

export class ComparePublishedTools {
  constructor(private readonly reader: ToolCatalogReader) {}

  async execute(rawSlugs: string | null | undefined): Promise<CompareToolsResult> {
    const trimmed = typeof rawSlugs === 'string' ? rawSlugs.trim() : '';
    if (!trimmed) {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'Informe de 2 a 4 ferramentas únicas em slugs separados por vírgula.',
        statusCode: 400,
        details: [{ field: 'slugs', message: 'Parâmetro slugs é obrigatório (2 a 4 itens).' }],
      });
    }

    const parts = trimmed
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0);

    if (parts.length < 2 || parts.length > 4) {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'A comparação aceita entre 2 e 4 ferramentas por vez.',
        statusCode: 400,
        details: [
          {
            field: 'slugs',
            message: `Foram informadas ${parts.length} opções; selecione de 2 a 4 ferramentas.`,
          },
        ],
      });
    }

    const seen = new Set<string>();
    for (const slug of parts) {
      if (!SLUG_PATTERN.test(slug) || slug.length > 96) {
        throw new ApiDomainError({
          code: 'INVALID_QUERY',
          message: `Identificador de ferramenta inválido: "${slug}".`,
          statusCode: 400,
          details: [
            {
              field: 'slugs',
              message: 'Use apenas letras minúsculas, números e hífens em cada slug.',
            },
          ],
        });
      }
      if (seen.has(slug)) {
        throw new ApiDomainError({
          code: 'INVALID_QUERY',
          message: `Ferramenta duplicada na comparação: "${slug}". Escolha opções distintas.`,
          statusCode: 400,
          details: [
            {
              field: 'slugs',
              message: 'Não é permitido repetir a mesma ferramenta na comparação.',
            },
          ],
        });
      }
      seen.add(slug);
    }

    const found = await this.reader.findPublishedBySlugs(parts);
    const bySlug = new Map(found.map((item) => [item.slug, item]));

    const items: ToolDetailEntity[] = [];
    const unavailableSlugs: string[] = [];

    // Mantém estritamente a ordem definida na URL e nunca completa com outro produto
    for (const slug of parts) {
      const match = bySlug.get(slug);
      if (match) {
        items.push(match);
      } else {
        unavailableSlugs.push(slug);
      }
    }

    return {
      requestedSlugs: parts,
      items,
      unavailableSlugs,
      criteria: TOOL_COMPARISON_CRITERIA,
      editorialOriginNote:
        'Comparação gerada a partir das fichas editoriais da Orbyze com critérios fixos e datas de verificação individuais.',
    };
  }
}

export class EstimateToolApiCost {
  execute(input: EstimateApiCostInput): EstimateApiCostResult {
    try {
      return estimateApiMonthlyCost(input);
    } catch (error) {
      if (error instanceof EstimatorValidationError) {
        throw new ApiDomainError({
          code: 'INVALID_ESTIMATE_INPUT',
          message: error.issues[0]?.message ?? 'Dados inválidos para simulação.',
          statusCode: 400,
          details: error.issues.map((issue) => ({
            field: issue.field,
            message: issue.message,
          })),
        });
      }
      throw error;
    }
  }
}
