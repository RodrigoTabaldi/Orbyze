import type {
  RadarRightsDecision,
  RadarSource,
  RadarSourceCategory,
  RadarSourceFetchFormat,
  RadarSourceIndependence,
  RadarSourceRightsPolicy,
  RadarSourceType,
} from './radar-source.entity.js';

export interface RadarValidationIssue {
  readonly field: string;
  readonly message: string;
}

export const RADAR_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LANGUAGE_PATTERN = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;
const DOMAIN_LABEL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  '0.0.0.0',
  '127.0.0.1',
  '::1',
  'metadata.google.internal',
]);

function isIpLiteral(host: string): boolean {
  const cleaned = host.replace(/^\[|\]$/g, '');
  // IPv4 literal
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(cleaned)) {
    return true;
  }
  // IPv6 literal
  if (cleaned.includes(':')) {
    return true;
  }
  return false;
}

function isBlockedInternalHost(host: string): boolean {
  if (BLOCKED_HOSTNAMES.has(host)) {
    return true;
  }
  if (
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    host.endsWith('.localdomain')
  ) {
    return true;
  }
  return isIpLiteral(host);
}

export function normalizeApprovedDomain(raw: string): {
  readonly domain: string | null;
  readonly error: string | null;
} {
  const trimmed = raw.trim().toLowerCase().replace(/\.+$/, '');
  if (!trimmed || trimmed.length > 253) {
    return { domain: null, error: 'Domínio inválido ou vazio.' };
  }
  if (trimmed.includes('://') || trimmed.includes('/') || trimmed.includes(':')) {
    return {
      domain: null,
      error: 'Informe apenas o hostname do domínio (sem protocolo, porta ou caminho).',
    };
  }
  if (isBlockedInternalHost(trimmed)) {
    return { domain: null, error: 'Domínios locais, internos ou IPs diretos são proibidos.' };
  }
  const labels = trimmed.split('.');
  if (labels.length < 2 || labels.some((label) => !DOMAIN_LABEL_PATTERN.test(label))) {
    return { domain: null, error: `Domínio "${raw}" possui formato inválido.` };
  }
  return { domain: trimmed, error: null };
}

export function hostMatchesApprovedDomains(
  hostname: string,
  approvedDomains: readonly string[],
): boolean {
  const normalizedHost = hostname.toLowerCase().replace(/\.+$/, '');
  return approvedDomains.some(
    (domain) => normalizedHost === domain || normalizedHost.endsWith(`.${domain}`),
  );
}

export function validateApprovedEndpointUrl(
  rawUrl: string,
  approvedDomains: readonly string[],
): { readonly url: string | null; readonly error: string | null } {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) {
    return { url: null, error: 'Endpoint vazio ou excede 1000 caracteres.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { url: null, error: `URL de endpoint inválida: "${rawUrl}".` };
  }

  if (parsed.protocol !== 'https:') {
    return { url: null, error: 'Endpoints aprovados devem usar exclusivamente HTTPS.' };
  }
  if (parsed.username || parsed.password) {
    return { url: null, error: 'Endpoints não podem conter credenciais embutidas na URL.' };
  }
  if (parsed.port && parsed.port !== '443') {
    return { url: null, error: 'Apenas a porta padrão HTTPS (443) é permitida em endpoints.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (isBlockedInternalHost(host)) {
    return { url: null, error: 'Endpoints para hosts locais, internos ou IPs são proibidos.' };
  }
  if (!hostMatchesApprovedDomains(host, approvedDomains)) {
    return {
      url: null,
      error: `O host "${host}" do endpoint não pertence aos domínios aprovados da fonte.`,
    };
  }

  return { url: parsed.toString(), error: null };
}

export interface NormalizedRadarSourceInput {
  readonly slug: string;
  readonly name: string;
  readonly organization: string;
  readonly category: RadarSourceCategory;
  readonly language: string;
  readonly topics: readonly string[];
  readonly approvedDomains: readonly string[];
  readonly approvedEndpoints: readonly string[];
  readonly sourceType: RadarSourceType;
  readonly independence: RadarSourceIndependence;
  readonly fetchFormat: RadarSourceFetchFormat;
  readonly fetchIntervalMinutes: number;
  readonly maxItemsPerRun: number;
  readonly maxRequestsPerHour: number;
  readonly isDemo: boolean;
  readonly ownerUserId: string | null;
  readonly rightsVerificationRef: string | null;
  readonly rightsNotes: string | null;
  readonly rights: RadarSourceRightsPolicy;
}

export function validateRadarSourceFields(input: {
  slug: string;
  name: string;
  organization: string;
  language: string;
  topics: readonly string[];
  approvedDomains: readonly string[];
  approvedEndpoints: readonly string[];
  fetchIntervalMinutes: number;
  maxItemsPerRun: number;
  maxRequestsPerHour: number;
  rightsVerificationRef?: string | null;
}): RadarValidationIssue[] {
  const issues: RadarValidationIssue[] = [];

  if (!RADAR_SLUG_PATTERN.test(input.slug) || input.slug.length < 3 || input.slug.length > 80) {
    issues.push({
      field: 'slug',
      message: 'Slug deve conter apenas letras minúsculas, números e hífens (3 a 80 caracteres).',
    });
  }

  if (input.name.trim().length < 2 || input.name.trim().length > 140) {
    issues.push({ field: 'name', message: 'Nome da fonte deve ter entre 2 e 140 caracteres.' });
  }

  if (input.organization.trim().length < 2 || input.organization.trim().length > 140) {
    issues.push({
      field: 'organization',
      message: 'Organização deve ter entre 2 e 140 caracteres.',
    });
  }

  if (!LANGUAGE_PATTERN.test(input.language.trim())) {
    issues.push({
      field: 'language',
      message: 'Idioma deve seguir formato BCP-47 simples (ex.: "pt-BR", "en", "es").',
    });
  }

  if (input.topics.length > 20) {
    issues.push({ field: 'topics', message: 'Máximo de 20 temas por fonte.' });
  }

  const normalizedDomains: string[] = [];
  for (const rawDomain of input.approvedDomains) {
    const res = normalizeApprovedDomain(rawDomain);
    if (res.error || !res.domain) {
      issues.push({
        field: 'approvedDomains',
        message: res.error ?? 'Domínio inválido.',
      });
    } else {
      normalizedDomains.push(res.domain);
    }
  }

  for (const rawEndpoint of input.approvedEndpoints) {
    const res = validateApprovedEndpointUrl(rawEndpoint, normalizedDomains);
    if (res.error) {
      issues.push({
        field: 'approvedEndpoints',
        message: res.error,
      });
    }
  }

  if (
    !Number.isInteger(input.fetchIntervalMinutes) ||
    input.fetchIntervalMinutes < 15 ||
    input.fetchIntervalMinutes > 10080
  ) {
    issues.push({
      field: 'fetchIntervalMinutes',
      message: 'Frequência de coleta deve ser um inteiro entre 15 e 10080 minutos.',
    });
  }

  if (
    !Number.isInteger(input.maxItemsPerRun) ||
    input.maxItemsPerRun < 1 ||
    input.maxItemsPerRun > 100
  ) {
    issues.push({
      field: 'maxItemsPerRun',
      message: 'Limite de itens por execução deve estar entre 1 e 100.',
    });
  }

  if (
    !Number.isInteger(input.maxRequestsPerHour) ||
    input.maxRequestsPerHour < 1 ||
    input.maxRequestsPerHour > 60
  ) {
    issues.push({
      field: 'maxRequestsPerHour',
      message: 'Limite de requisições por hora deve estar entre 1 e 60.',
    });
  }

  if (input.rightsVerificationRef && input.rightsVerificationRef.trim().length > 500) {
    issues.push({
      field: 'rightsVerificationRef',
      message: 'Referência da verificação de direitos deve ter no máximo 500 caracteres.',
    });
  }

  return issues;
}

/**
 * Valida se uma fonte possui todos os requisitos documentados e permissões mínimas
 * para ser aprovada (ou retomada) para coleta no Radar.
 */
export function validateApprovalReadiness(source: RadarSource): RadarValidationIssue[] {
  const issues: RadarValidationIssue[] = [];

  if (source.isDemo) {
    issues.push({
      field: 'isDemo',
      message: 'Registros de demonstração não podem ser aprovados para coleta.',
    });
  }

  if (!source.ownerUserId) {
    issues.push({
      field: 'ownerUserId',
      message: 'Defina um usuário responsável antes de aprovar a fonte.',
    });
  }

  if (!source.rightsVerificationRef || source.rightsVerificationRef.trim().length < 3) {
    issues.push({
      field: 'rightsVerificationRef',
      message:
        'Informe a referência documentada da verificação de direitos antes de aprovar a fonte.',
    });
  }

  if (source.approvedDomains.length === 0) {
    issues.push({
      field: 'approvedDomains',
      message: 'Informe ao menos um domínio aprovado antes de aprovar a fonte.',
    });
  }

  if (source.approvedEndpoints.length === 0) {
    issues.push({
      field: 'approvedEndpoints',
      message: 'Informe ao menos um endpoint HTTPS aprovado antes de aprovar a fonte.',
    });
  } else {
    for (const endpoint of source.approvedEndpoints) {
      const check = validateApprovedEndpointUrl(endpoint, source.approvedDomains);
      if (check.error) {
        issues.push({ field: 'approvedEndpoints', message: check.error });
      }
    }
  }

  if (source.rights.allowCollect !== 'ALLOWED') {
    issues.push({
      field: 'rights.allowCollect',
      message:
        'Coleta bloqueada: a permissão "allowCollect" precisa estar explicitamente como ALLOWED.',
    });
  }

  if (source.rights.allowStore !== 'ALLOWED') {
    issues.push({
      field: 'rights.allowStore',
      message:
        'Armazenamento bloqueado: a permissão "allowStore" precisa estar explicitamente como ALLOWED.',
    });
  }

  return issues;
}

export function hasRightsChanged(
  before: RadarSourceRightsPolicy,
  after: RadarSourceRightsPolicy,
): boolean {
  const keys: (keyof RadarSourceRightsPolicy)[] = [
    'allowCollect',
    'allowStore',
    'allowSendToAi',
    'allowSummarize',
    'allowTranslate',
    'allowExcerptDisplay',
    'allowImageUse',
  ];
  return keys.some((key) => before[key] !== after[key]);
}

export function normalizeRightsDecision(
  value: RadarRightsDecision | undefined,
  fallback: RadarRightsDecision,
): RadarRightsDecision {
  return value ?? fallback;
}
