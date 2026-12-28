import type { ToolDetail } from '@orbyze/contracts';

export function formatTriStateLabel(value: 'yes' | 'no' | 'unknown'): string {
  switch (value) {
    case 'yes':
      return 'Sim';
    case 'no':
      return 'Não';
    case 'unknown':
      return 'Não informado';
  }
}

export function formatCurrencyAmount(value: string, currency: 'BRL' | 'USD'): string {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return `${currency} ${value}`;
  }
  const formatted = num.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === 'BRL' ? `R$ ${formatted}` : `US$ ${formatted}`;
}

/**
 * Adaptador de formulário para converter vírgula decimal em ponto (pt-BR -> API).
 */
export function normalizePortugueseDecimalInput(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes(',') && trimmed.includes('.')) {
    return trimmed; // deixa a validação explícita da API rejeitar notação ambígua
  }
  return trimmed.replace(',', '.');
}

export function formatToolCriterionValue(tool: ToolDetail, criterionKey: string): string {
  switch (criterionKey) {
    case 'pricingModel':
      return tool.pricingModel;
    case 'freeTier':
      return formatTriStateLabel(tool.freeTier);
    case 'interfacePortuguese':
      return formatTriStateLabel(tool.interfacePortuguese);
    case 'inputPortuguese':
      return formatTriStateLabel(tool.inputPortuguese);
    case 'availableInBrazil':
      return formatTriStateLabel(tool.availableInBrazil);
    case 'apiAvailable':
      return formatTriStateLabel(tool.apiAvailable);
    case 'exportAvailable':
      if (tool.exportAvailable === 'yes' && tool.exportFormats.length > 0) {
        return `Sim (${tool.exportFormats.join(', ')})`;
      }
      return formatTriStateLabel(tool.exportAvailable);
    case 'openSource':
      return formatTriStateLabel(tool.openSource);
    case 'localExecution':
      return formatTriStateLabel(tool.localExecution);
    case 'tasks':
      return tool.tasks.length > 0 ? tool.tasks.join(', ') : 'Não informado';
    case 'knownLimitations':
      return tool.knownLimitations.length > 0 ? tool.knownLimitations.join(' · ') : 'Não informado';
    case 'lastVerifiedAt': {
      const parsed = new Date(tool.lastVerifiedAt);
      if (Number.isNaN(parsed.getTime())) {
        return 'Não informado';
      }
      return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeZone: 'UTC',
      }).format(parsed);
    }
    default:
      return 'Não informado';
  }
}
