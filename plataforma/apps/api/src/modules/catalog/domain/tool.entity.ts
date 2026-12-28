export type ToolTriState = 'yes' | 'no' | 'unknown';

export type ToolCurrency = 'BRL' | 'USD';

export interface ToolSummaryEntity {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly summary: string | null;
  readonly topic: string | null;
  readonly vendor: string;
  readonly websiteUrl: string;
  readonly pricingModel: string;
  readonly freeTier: ToolTriState;
  readonly interfacePortuguese: ToolTriState;
  readonly inputPortuguese: ToolTriState;
  readonly availableInBrazil: ToolTriState;
  readonly openSource: ToolTriState;
  readonly localExecution: ToolTriState;
  readonly apiAvailable: ToolTriState;
  readonly exportAvailable: ToolTriState;
  readonly tasks: readonly string[];
  readonly lastVerifiedAt: string;
  readonly isFictional: boolean;
}

export interface ToolDetailEntity extends ToolSummaryEntity {
  readonly useCases: readonly string[];
  readonly exportFormats: readonly string[];
  readonly limits: Readonly<Record<string, string>>;
  readonly knownLimitations: readonly string[];
  readonly example: string | null;
  readonly pricingDetails: Readonly<Record<string, string | number | boolean | null>>;
  readonly bodyMarkdown: string;
  readonly editorialOriginNote: string;
}

export interface ToolComparisonCriterion {
  readonly key:
    | 'pricingModel'
    | 'freeTier'
    | 'interfacePortuguese'
    | 'inputPortuguese'
    | 'availableInBrazil'
    | 'apiAvailable'
    | 'exportAvailable'
    | 'openSource'
    | 'localExecution'
    | 'tasks'
    | 'knownLimitations'
    | 'lastVerifiedAt';
  readonly label: string;
}

export const TOOL_COMPARISON_CRITERIA: readonly ToolComparisonCriterion[] = [
  { key: 'pricingModel', label: 'Modelo de cobrança' },
  { key: 'freeTier', label: 'Plano gratuito' },
  { key: 'interfacePortuguese', label: 'Interface em português' },
  { key: 'inputPortuguese', label: 'Aceita conteúdo em português' },
  { key: 'availableInBrazil', label: 'Disponível no Brasil' },
  { key: 'apiAvailable', label: 'Disponibilidade de API' },
  { key: 'exportAvailable', label: 'Exportação de dados' },
  { key: 'openSource', label: 'Código aberto' },
  { key: 'localExecution', label: 'Execução local' },
  { key: 'tasks', label: 'Tarefas atendidas' },
  { key: 'knownLimitations', label: 'Limitações conhecidas' },
  { key: 'lastVerifiedAt', label: 'Última verificação' },
] as const;

export function parseTriState(value: unknown, fallback: ToolTriState = 'unknown'): ToolTriState {
  if (value === true || value === 'yes' || value === 'Sim' || value === 'sim') {
    return 'yes';
  }
  if (value === false || value === 'no' || value === 'Não' || value === 'nao') {
    return 'no';
  }
  if (value === 'unknown' || value === 'Não informado' || value === 'desconhecido') {
    return 'unknown';
  }
  return fallback;
}

export function normalizeTaskMatches(tasks: readonly string[], requestedTask: string): boolean {
  const needle = requestedTask.trim().toLowerCase();
  if (!needle) {
    return true;
  }

  const aliases: Record<string, string[]> = {
    atas: ['atas', 'reunioes-em-tarefas', 'reunioes', 'resumo-de-texto'],
    reunioes: ['reunioes-em-tarefas', 'atas', 'resumo-de-texto'],
    documentos: ['busca-por-fontes', 'rag', 'estudos'],
    estudar: ['estudos', 'perguntas-com-gabarito', 'busca-por-fontes'],
    programar: ['desenvolvimento-local', 'extracao-estruturada', 'classificacao', 'rag'],
  };

  const accepted = new Set([needle, ...(aliases[needle] ?? [])]);
  return tasks.some((t) => {
    const normalized = t.trim().toLowerCase();
    return accepted.has(normalized) || normalized.includes(needle);
  });
}
