import type { ToolCurrency } from './tool.entity.js';

export const ESTIMATOR_LIMITS = {
  MAX_CALLS: 10_000_000,
  MAX_TOKENS_PER_CALL: 1_000_000,
  MAX_PRICE_DECIMALS: 6,
  MAX_PRICE_PER_MILLION: 1_000_000,
} as const;

export interface EstimateApiCostInput {
  readonly calls: unknown;
  readonly inputTokens: unknown;
  readonly outputTokens: unknown;
  readonly currency: unknown;
  readonly inputPerMillion: unknown;
  readonly outputPerMillion: unknown;
}

export interface EstimateApiCostResult {
  readonly input: string;
  readonly output: string;
  readonly total: string;
  readonly currency: ToolCurrency;
  readonly exactInput: string;
  readonly exactOutput: string;
  readonly exactTotal: string;
  readonly roundedItemsDiffer: boolean;
  readonly roundingNote: string | null;
}

export interface EstimatorFieldIssue {
  readonly field: string;
  readonly message: string;
}

export class EstimatorValidationError extends Error {
  readonly issues: readonly EstimatorFieldIssue[];

  constructor(issues: readonly EstimatorFieldIssue[]) {
    super('Dados inválidos para simulação de consumo de API.');
    this.name = 'EstimatorValidationError';
    this.issues = issues;
  }
}

const STRICT_INTEGER_PATTERN = /^\d+$/;
const STRICT_DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/;

function parseNonNegativeInteger(
  raw: unknown,
  field: string,
  max: number,
  issues: EstimatorFieldIssue[],
): number | null {
  if (raw === undefined || raw === null || raw === '') {
    issues.push({ field, message: 'Campo obrigatório.' });
    return null;
  }

  let parsed: number;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || !Number.isInteger(raw)) {
      issues.push({ field, message: 'Informe um número inteiro válido.' });
      return null;
    }
    parsed = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!STRICT_INTEGER_PATTERN.test(trimmed)) {
      issues.push({ field, message: 'Informe apenas dígitos inteiros positivos ou zero.' });
      return null;
    }
    parsed = Number(trimmed);
  } else {
    issues.push({ field, message: 'Formato numérico inválido.' });
    return null;
  }

  if (parsed < 0 || parsed > max) {
    issues.push({
      field,
      message: `Informe um valor entre 0 e ${max.toLocaleString('pt-BR')}.`,
    });
    return null;
  }

  return parsed;
}

/**
 * Faz o parse de um preço decimal (aceitando ponto ou vírgula única em português,
 * rejeitando notação ambígua com múltiplos separadores ou expoentes) e retorna
 * o inteiro escalado por 10^6 (micro-unidades).
 */
function parsePriceScaledMicro(
  raw: unknown,
  field: string,
  issues: EstimatorFieldIssue[],
): bigint | null {
  if (raw === undefined || raw === null || raw === '') {
    issues.push({ field, message: 'Informe o preço por milhão de tokens (0 ou maior).' });
    return null;
  }

  let normalized: string;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) {
      issues.push({ field, message: 'Informe um número finito não negativo.' });
      return null;
    }
    // Evita notação científica implícita para números pequenos
    normalized = raw.toFixed(ESTIMATOR_LIMITS.MAX_PRICE_DECIMALS).replace(/\.?0+$/, '') || '0';
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      issues.push({ field, message: 'Campo obrigatório.' });
      return null;
    }
    if (trimmed.includes(',') && trimmed.includes('.')) {
      issues.push({
        field,
        message:
          'Notação ambígua: use apenas vírgula ou ponto como separador decimal, sem separador de milhar.',
      });
      return null;
    }
    normalized = trimmed.replace(',', '.');
  } else {
    issues.push({ field, message: 'Formato numérico inválido.' });
    return null;
  }

  if (!STRICT_DECIMAL_PATTERN.test(normalized)) {
    issues.push({
      field,
      message: 'Informe um número decimal válido não negativo (ex.: 2,00 ou 0,004).',
    });
    return null;
  }

  const [intPart = '0', fracPart = ''] = normalized.split('.');
  if (fracPart.length > ESTIMATOR_LIMITS.MAX_PRICE_DECIMALS) {
    issues.push({
      field,
      message: `Use no máximo ${ESTIMATOR_LIMITS.MAX_PRICE_DECIMALS} casas decimais.`,
    });
    return null;
  }

  const numericApprox = Number(normalized);
  if (!Number.isFinite(numericApprox) || numericApprox > ESTIMATOR_LIMITS.MAX_PRICE_PER_MILLION) {
    issues.push({
      field,
      message: `Preço por milhão deve estar entre 0 e ${ESTIMATOR_LIMITS.MAX_PRICE_PER_MILLION.toLocaleString('pt-BR')}.`,
    });
    return null;
  }

  const paddedFrac = fracPart.padEnd(ESTIMATOR_LIMITS.MAX_PRICE_DECIMALS, '0');
  return BigInt(intPart) * 1_000_000n + BigInt(paddedFrac);
}

/**
 * Arredonda `numerator / 10^12` para 2 casas decimais usando metade para cima (half-up).
 */
function roundScale12ToCents(numerator: bigint): bigint {
  const half = 5_000_000_000n; // 0.5 * 10^10
  const divisor = 10_000_000_000n; // 10^10
  return (numerator + half) / divisor;
}

function formatCents(cents: bigint): string {
  const whole = cents / 100n;
  const rem = (cents % 100n).toString().padStart(2, '0');
  return `${whole}.${rem}`;
}

function formatExactScale12(numerator: bigint): string {
  const scale = 1_000_000_000_000n;
  const whole = numerator / scale;
  const rem = (numerator % scale).toString().padStart(12, '0').replace(/0+$/, '');
  return rem.length > 0 ? `${whole}.${rem}` : `${whole}.00`;
}

/**
 * Calcula custo mensal estimado de API com aritmética decimal exata (BigInt).
 * Fórmula:
 *   inputExact  = (calls * inputTokens  * inputPerMillion)  / 1_000_000
 *   outputExact = (calls * outputTokens * outputPerMillion) / 1_000_000
 *   totalExact  = inputExact + outputExact
 * Arredonda cada parcela e o total (a partir da soma exata) com metade para cima.
 */
export function estimateApiMonthlyCost(input: EstimateApiCostInput): EstimateApiCostResult {
  const issues: EstimatorFieldIssue[] = [];

  const calls = parseNonNegativeInteger(input.calls, 'calls', ESTIMATOR_LIMITS.MAX_CALLS, issues);
  const inputTokens = parseNonNegativeInteger(
    input.inputTokens,
    'inputTokens',
    ESTIMATOR_LIMITS.MAX_TOKENS_PER_CALL,
    issues,
  );
  const outputTokens = parseNonNegativeInteger(
    input.outputTokens,
    'outputTokens',
    ESTIMATOR_LIMITS.MAX_TOKENS_PER_CALL,
    issues,
  );

  const rawCurrency = typeof input.currency === 'string' ? input.currency.trim().toUpperCase() : '';
  if (rawCurrency !== 'BRL' && rawCurrency !== 'USD') {
    issues.push({ field: 'currency', message: 'Moeda deve ser BRL ou USD.' });
  }

  const inputPriceMicro = parsePriceScaledMicro(input.inputPerMillion, 'inputPerMillion', issues);
  const outputPriceMicro = parsePriceScaledMicro(
    input.outputPerMillion,
    'outputPerMillion',
    issues,
  );

  if (
    issues.length > 0 ||
    calls === null ||
    inputTokens === null ||
    outputTokens === null ||
    inputPriceMicro === null ||
    outputPriceMicro === null
  ) {
    throw new EstimatorValidationError(issues);
  }

  // Escala 10^12: (calls * tokens) * (priceMicro) / 10^6, logo numerador já está em 10^12
  const inputNumerator = BigInt(calls) * BigInt(inputTokens) * inputPriceMicro;
  const outputNumerator = BigInt(calls) * BigInt(outputTokens) * outputPriceMicro;
  const totalNumerator = inputNumerator + outputNumerator;

  const inputCents = roundScale12ToCents(inputNumerator);
  const outputCents = roundScale12ToCents(outputNumerator);
  const totalCents = roundScale12ToCents(totalNumerator);

  const roundedItemsDiffer = inputCents + outputCents !== totalCents;
  const roundingNote = roundedItemsDiffer
    ? 'O total foi arredondado a partir da soma exata (metade para cima), podendo diferir em centavos da soma dos valores exibidos individualmente.'
    : null;

  return {
    input: formatCents(inputCents),
    output: formatCents(outputCents),
    total: formatCents(totalCents),
    currency: rawCurrency as ToolCurrency,
    exactInput: formatExactScale12(inputNumerator),
    exactOutput: formatExactScale12(outputNumerator),
    exactTotal: formatExactScale12(totalNumerator),
    roundedItemsDiffer,
    roundingNote,
  };
}
