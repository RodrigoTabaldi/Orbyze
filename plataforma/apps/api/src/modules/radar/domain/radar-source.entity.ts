export const MAX_RADAR_SOURCES = 100;

export const RADAR_SOURCE_CATEGORIES = [
  'PRIMARY_LAB',
  'SCIENTIFIC_INSTITUTION',
  'INDEPENDENT_MEDIA',
  'PUBLIC_BODY',
  'BRAZILIAN_COVERAGE',
  'COMMUNITY_ECOSYSTEM',
  'OTHER',
] as const;
export type RadarSourceCategory = (typeof RADAR_SOURCE_CATEGORIES)[number];

export const RADAR_SOURCE_TYPES = [
  'PRIMARY_ANNOUNCEMENT',
  'INDEPENDENT_REPORTING',
  'SCIENTIFIC_PUBLICATION',
  'PUBLIC_INSTITUTION',
  'COMMUNITY_CURATED',
] as const;
export type RadarSourceType = (typeof RADAR_SOURCE_TYPES)[number];

export const RADAR_SOURCE_INDEPENDENCES = [
  'INDEPENDENT',
  'PRIMARY_VENDOR',
  'ACADEMIC',
  'GOVERNMENT',
  'AFFILIATED',
] as const;
export type RadarSourceIndependence = (typeof RADAR_SOURCE_INDEPENDENCES)[number];

export const RADAR_SOURCE_FETCH_FORMATS = ['RSS', 'ATOM', 'JSON_FEED'] as const;
export type RadarSourceFetchFormat = (typeof RADAR_SOURCE_FETCH_FORMATS)[number];

export const RADAR_SOURCE_STATUSES = ['DRAFT', 'APPROVED', 'PAUSED', 'ARCHIVED'] as const;
export type RadarSourceStatus = (typeof RADAR_SOURCE_STATUSES)[number];

export const RADAR_RIGHTS_DECISIONS = ['UNKNOWN', 'ALLOWED', 'DENIED'] as const;
export type RadarRightsDecision = (typeof RADAR_RIGHTS_DECISIONS)[number];

export const RADAR_RIGHTS_PURPOSES = [
  'allowCollect',
  'allowStore',
  'allowSendToAi',
  'allowSummarize',
  'allowTranslate',
  'allowExcerptDisplay',
  'allowImageUse',
] as const;
export type RadarRightsPurpose = (typeof RADAR_RIGHTS_PURPOSES)[number];

export const RADAR_SOURCE_AUDIT_ACTIONS = [
  'CREATED',
  'UPDATED',
  'APPROVED',
  'PAUSED',
  'RESUMED',
  'ARCHIVED',
  'RIGHTS_UPDATED',
] as const;
export type RadarSourceAuditAction = (typeof RADAR_SOURCE_AUDIT_ACTIONS)[number];

export interface RadarSourceRightsPolicy {
  readonly allowCollect: RadarRightsDecision;
  readonly allowStore: RadarRightsDecision;
  readonly allowSendToAi: RadarRightsDecision;
  readonly allowSummarize: RadarRightsDecision;
  readonly allowTranslate: RadarRightsDecision;
  readonly allowExcerptDisplay: RadarRightsDecision;
  readonly allowImageUse: RadarRightsDecision;
}

export interface RadarEffectivePermissions {
  readonly collect: boolean;
  readonly store: boolean;
  readonly sendToAi: boolean;
  readonly summarize: boolean;
  readonly translate: boolean;
  readonly excerptDisplay: boolean;
  readonly imageUse: boolean;
}

export interface RadarSource {
  readonly id: string;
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
  readonly status: RadarSourceStatus;
  readonly isDemo: boolean;
  readonly ownerUserId: string | null;
  readonly rightsReviewedAt: string | null;
  readonly rightsReviewedById: string | null;
  readonly rightsVerificationRef: string | null;
  readonly rightsNotes: string | null;
  readonly rights: RadarSourceRightsPolicy;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface RadarSourceAuditEvent {
  readonly id: string;
  readonly sourceId: string;
  readonly actorUserId: string | null;
  readonly action: RadarSourceAuditAction;
  readonly fromStatus: RadarSourceStatus | null;
  readonly toStatus: RadarSourceStatus;
  readonly reason: string | null;
  readonly requestId: string | null;
  readonly snapshotJson: Record<string, unknown>;
  readonly createdAt: string;
}

export const DEFAULT_RADAR_RIGHTS_POLICY: RadarSourceRightsPolicy = {
  allowCollect: 'UNKNOWN',
  allowStore: 'UNKNOWN',
  allowSendToAi: 'UNKNOWN',
  allowSummarize: 'UNKNOWN',
  allowTranslate: 'UNKNOWN',
  allowExcerptDisplay: 'UNKNOWN',
  allowImageUse: 'UNKNOWN',
};

/**
 * Valores desconhecidos ('UNKNOWN') ou negados ('DENIED') bloqueiam a finalidade.
 * Apenas 'ALLOWED' autoriza o uso correspondente.
 */
export function isPurposePermitted(
  policy: RadarSourceRightsPolicy,
  purpose: RadarRightsPurpose,
): boolean {
  return policy[purpose] === 'ALLOWED';
}

export function resolveEffectivePermissions(
  policy: RadarSourceRightsPolicy,
): RadarEffectivePermissions {
  return {
    collect: isPurposePermitted(policy, 'allowCollect'),
    store: isPurposePermitted(policy, 'allowStore'),
    sendToAi: isPurposePermitted(policy, 'allowSendToAi'),
    summarize: isPurposePermitted(policy, 'allowSummarize'),
    translate: isPurposePermitted(policy, 'allowTranslate'),
    excerptDisplay: isPurposePermitted(policy, 'allowExcerptDisplay'),
    imageUse: isPurposePermitted(policy, 'allowImageUse'),
  };
}

/**
 * Determina se a fonte está apta a entrar na fila de coleta agendada.
 * Fontes não aprovadas, registros de demonstração ou sem permissão explícita
 * de coleta e armazenamento nunca entram na coleta.
 */
export function canSourceEnterCollection(source: RadarSource): boolean {
  if (source.status !== 'APPROVED') {
    return false;
  }
  if (source.isDemo) {
    return false;
  }
  if (source.approvedDomains.length === 0 || source.approvedEndpoints.length === 0) {
    return false;
  }
  return (
    isPurposePermitted(source.rights, 'allowCollect') &&
    isPurposePermitted(source.rights, 'allowStore')
  );
}
