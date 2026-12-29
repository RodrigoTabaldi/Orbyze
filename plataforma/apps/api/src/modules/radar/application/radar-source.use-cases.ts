import crypto from 'node:crypto';
import { ApiDomainError } from '../../../common/api-error.js';
import {
  canSourceEnterCollection,
  DEFAULT_RADAR_RIGHTS_POLICY,
  MAX_RADAR_SOURCES,
  RADAR_RIGHTS_DECISIONS,
  RADAR_SOURCE_CATEGORIES,
  RADAR_SOURCE_FETCH_FORMATS,
  RADAR_SOURCE_INDEPENDENCES,
  RADAR_SOURCE_STATUSES,
  RADAR_SOURCE_TYPES,
  resolveEffectivePermissions,
  type RadarEffectivePermissions,
  type RadarRightsDecision,
  type RadarSource,
  type RadarSourceAuditEvent,
  type RadarSourceCategory,
  type RadarSourceFetchFormat,
  type RadarSourceIndependence,
  type RadarSourceRightsPolicy,
  type RadarSourceStatus,
  type RadarSourceType,
} from '../domain/radar-source.entity.js';
import {
  resolveRadarTransition,
  type RadarGovernanceAction,
} from '../domain/radar-source-state-machine.js';
import {
  hasRightsChanged,
  normalizeApprovedDomain,
  validateApprovedEndpointUrl,
  validateApprovalReadiness,
  validateRadarSourceFields,
} from '../domain/radar-source-validation.js';
import type { ListRadarSourcesFilter, RadarSourceRepository } from './radar-source.port.js';

export interface RadarActorContext {
  readonly userId: string;
  readonly requestId?: string | null;
}

export interface RadarSourceDetailResult {
  readonly source: RadarSource;
  readonly effectivePermissions: RadarEffectivePermissions;
  readonly collectible: boolean;
  readonly auditEvents: readonly RadarSourceAuditEvent[];
}

export interface RadarSourcePolicyResult {
  readonly sourceId: string;
  readonly slug: string;
  readonly status: RadarSourceStatus;
  readonly isDemo: boolean;
  readonly collectible: boolean;
  readonly approvedDomains: readonly string[];
  readonly approvedEndpoints: readonly string[];
  readonly ownerUserId: string | null;
  readonly rightsReviewedAt: string | null;
  readonly rightsReviewedById: string | null;
  readonly rightsVerificationRef: string | null;
  readonly rightsNotes: string | null;
  readonly rights: RadarSourceRightsPolicy;
  readonly effectivePermissions: RadarEffectivePermissions;
}

function asTrimmedString(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim() : undefined;
}

function asNullableString(value: unknown): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return undefined;
}

function asStringArray(value: unknown): string[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function asEnum<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  field: string,
  required: boolean,
): T[number] | undefined {
  if (value === undefined) {
    if (required) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: `Campo obrigatório "${field}" não informado.`,
        statusCode: 400,
        details: [{ field, message: `Informe um valor válido para ${field}.` }],
      });
    }
    return undefined;
  }
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new ApiDomainError({
      code: 'VALIDATION_ERROR',
      message: `Valor inválido para "${field}".`,
      statusCode: 400,
      details: [
        {
          field,
          message: `Valores permitidos para ${field}: ${allowed.join(', ')}.`,
        },
      ],
    });
  }
  return value as T[number];
}

function parseRightsPolicy(
  rawRights: unknown,
  fallback: RadarSourceRightsPolicy,
): RadarSourceRightsPolicy {
  if (rawRights === undefined) {
    return fallback;
  }
  if (!rawRights || typeof rawRights !== 'object' || Array.isArray(rawRights)) {
    throw new ApiDomainError({
      code: 'VALIDATION_ERROR',
      message: 'Política de direitos deve ser um objeto válido.',
      statusCode: 400,
      details: [{ field: 'rights', message: 'Informe um objeto de permissões por finalidade.' }],
    });
  }

  const record = rawRights as Record<string, unknown>;
  const pick = (key: keyof RadarSourceRightsPolicy): RadarRightsDecision => {
    const val = record[key];
    if (val === undefined) {
      return fallback[key];
    }
    if (typeof val !== 'string' || !RADAR_RIGHTS_DECISIONS.includes(val as RadarRightsDecision)) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: `Decisão de direitos inválida para "${key}".`,
        statusCode: 400,
        details: [
          {
            field: `rights.${key}`,
            message: `Valores permitidos: ${RADAR_RIGHTS_DECISIONS.join(', ')}.`,
          },
        ],
      });
    }
    return val as RadarRightsDecision;
  };

  return {
    allowCollect: pick('allowCollect'),
    allowStore: pick('allowStore'),
    allowSendToAi: pick('allowSendToAi'),
    allowSummarize: pick('allowSummarize'),
    allowTranslate: pick('allowTranslate'),
    allowExcerptDisplay: pick('allowExcerptDisplay'),
    allowImageUse: pick('allowImageUse'),
  };
}

function dedupeDomainsAndEndpoints(
  rawDomains: readonly string[],
  rawEndpoints: readonly string[],
): { domains: string[]; endpoints: string[] } {
  const domains: string[] = [];
  const seenDomains = new Set<string>();
  for (const raw of rawDomains) {
    const normalized = normalizeApprovedDomain(raw);
    if (normalized.domain && !seenDomains.has(normalized.domain)) {
      seenDomains.add(normalized.domain);
      domains.push(normalized.domain);
    }
  }

  const endpoints: string[] = [];
  const seenEndpoints = new Set<string>();
  for (const raw of rawEndpoints) {
    const validated = validateApprovedEndpointUrl(raw, domains);
    if (validated.url && !seenEndpoints.has(validated.url)) {
      seenEndpoints.add(validated.url);
      endpoints.push(validated.url);
    }
  }

  return { domains, endpoints };
}

export class RadarSourceUseCases {
  constructor(private readonly repo: RadarSourceRepository) {}

  async listSources(rawQuery: Record<string, unknown>): Promise<{
    items: Array<{
      source: RadarSource;
      effectivePermissions: RadarEffectivePermissions;
      collectible: boolean;
    }>;
    capacity: { activeCount: number; maxSources: number };
  }> {
    const status = asEnum(rawQuery.status, RADAR_SOURCE_STATUSES, 'status', false) as
      RadarSourceStatus | undefined;
    const category = asEnum(rawQuery.category, RADAR_SOURCE_CATEGORIES, 'category', false) as
      RadarSourceCategory | undefined;
    const independence = asEnum(
      rawQuery.independence,
      RADAR_SOURCE_INDEPENDENCES,
      'independence',
      false,
    ) as RadarSourceIndependence | undefined;
    const includeDemo = rawQuery.includeDemo === true || rawQuery.includeDemo === 'true';
    const q = asTrimmedString(rawQuery.q);

    const filter: ListRadarSourcesFilter = {
      status,
      category,
      independence,
      includeDemo,
      q,
    };

    const [sources, activeCount] = await Promise.all([
      this.repo.listSources(filter),
      this.repo.countNonArchivedSources(),
    ]);

    return {
      items: sources.map((source) => ({
        source,
        effectivePermissions: resolveEffectivePermissions(source.rights),
        collectible: canSourceEnterCollection(source),
      })),
      capacity: {
        activeCount,
        maxSources: MAX_RADAR_SOURCES,
      },
    };
  }

  async listCollectibleSources(): Promise<RadarSource[]> {
    const candidates = await this.repo.listCollectibleSources();
    return candidates.filter((source) => canSourceEnterCollection(source));
  }

  async getSourceDetail(id: string): Promise<RadarSourceDetailResult> {
    const source = await this.repo.findById(id);
    if (!source) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_NOT_FOUND',
        message: 'Fonte do Radar não encontrada.',
        statusCode: 404,
      });
    }

    const auditEvents = await this.repo.listAuditEvents(source.id);
    return {
      source,
      effectivePermissions: resolveEffectivePermissions(source.rights),
      collectible: canSourceEnterCollection(source),
      auditEvents,
    };
  }

  async getSourcePolicy(id: string): Promise<RadarSourcePolicyResult> {
    const source = await this.repo.findById(id);
    if (!source) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_NOT_FOUND',
        message: 'Fonte do Radar não encontrada.',
        statusCode: 404,
      });
    }

    return {
      sourceId: source.id,
      slug: source.slug,
      status: source.status,
      isDemo: source.isDemo,
      collectible: canSourceEnterCollection(source),
      approvedDomains: source.approvedDomains,
      approvedEndpoints: source.approvedEndpoints,
      ownerUserId: source.ownerUserId,
      rightsReviewedAt: source.rightsReviewedAt,
      rightsReviewedById: source.rightsReviewedById,
      rightsVerificationRef: source.rightsVerificationRef,
      rightsNotes: source.rightsNotes,
      rights: source.rights,
      effectivePermissions: resolveEffectivePermissions(source.rights),
    };
  }

  async createSource(
    rawBody: Record<string, unknown>,
    actor: RadarActorContext,
  ): Promise<RadarSourceDetailResult> {
    const activeCount = await this.repo.countNonArchivedSources();
    if (activeCount >= MAX_RADAR_SOURCES) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_CAPACITY_REACHED',
        message: `Capacidade máxima de ${MAX_RADAR_SOURCES} fontes atingida. Arquive uma fonte antes de cadastrar outra.`,
        statusCode: 409,
      });
    }

    const slug = (asTrimmedString(rawBody.slug) ?? '').toLowerCase();
    const name = asTrimmedString(rawBody.name) ?? '';
    const organization = asTrimmedString(rawBody.organization) ?? '';
    const category = asEnum(
      rawBody.category,
      RADAR_SOURCE_CATEGORIES,
      'category',
      true,
    ) as RadarSourceCategory;
    const language = asTrimmedString(rawBody.language) ?? '';
    const topics = asStringArray(rawBody.topics) ?? [];
    const rawDomains = asStringArray(rawBody.approvedDomains) ?? [];
    const rawEndpoints = asStringArray(rawBody.approvedEndpoints) ?? [];
    const sourceType = asEnum(
      rawBody.sourceType,
      RADAR_SOURCE_TYPES,
      'sourceType',
      true,
    ) as RadarSourceType;
    const independence = asEnum(
      rawBody.independence,
      RADAR_SOURCE_INDEPENDENCES,
      'independence',
      true,
    ) as RadarSourceIndependence;
    const fetchFormat = (asEnum(
      rawBody.fetchFormat ?? 'RSS',
      RADAR_SOURCE_FETCH_FORMATS,
      'fetchFormat',
      false,
    ) ?? 'RSS') as RadarSourceFetchFormat;

    const fetchIntervalMinutes =
      typeof rawBody.fetchIntervalMinutes === 'number' ? rawBody.fetchIntervalMinutes : 60;
    const maxItemsPerRun = typeof rawBody.maxItemsPerRun === 'number' ? rawBody.maxItemsPerRun : 20;
    const maxRequestsPerHour =
      typeof rawBody.maxRequestsPerHour === 'number' ? rawBody.maxRequestsPerHour : 4;
    const isDemo = rawBody.isDemo === true;
    const ownerUserId =
      rawBody.ownerUserId === undefined
        ? actor.userId
        : (asNullableString(rawBody.ownerUserId) ?? null);
    const rightsVerificationRef = asNullableString(rawBody.rightsVerificationRef) ?? null;
    const rightsNotes = asNullableString(rawBody.rightsNotes) ?? null;
    const rights = parseRightsPolicy(rawBody.rights, DEFAULT_RADAR_RIGHTS_POLICY);

    const issues = validateRadarSourceFields({
      slug,
      name,
      organization,
      language,
      topics,
      approvedDomains: rawDomains,
      approvedEndpoints: rawEndpoints,
      fetchIntervalMinutes,
      maxItemsPerRun,
      maxRequestsPerHour,
      rightsVerificationRef,
    });

    if (issues.length > 0) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para cadastro da fonte do Radar.',
        statusCode: 400,
        details: issues,
      });
    }

    const existing = await this.repo.findBySlug(slug);
    if (existing) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_SLUG_CONFLICT',
        message: `Já existe uma fonte cadastrada com o slug "${slug}".`,
        statusCode: 409,
      });
    }

    const { domains, endpoints } = dedupeDomainsAndEndpoints(rawDomains, rawEndpoints);
    const id = `rsrc_${crypto.randomUUID().replace(/-/g, '')}`;

    const created = await this.repo.createSource({
      id,
      slug,
      name,
      organization,
      category,
      language,
      topics: [...new Set(topics.map((t) => t.toLowerCase()))],
      approvedDomains: domains,
      approvedEndpoints: endpoints,
      sourceType,
      independence,
      fetchFormat,
      fetchIntervalMinutes,
      maxItemsPerRun,
      maxRequestsPerHour,
      isDemo,
      ownerUserId,
      rightsVerificationRef,
      rightsNotes,
      rights,
      actorUserId: actor.userId,
      requestId: actor.requestId ?? null,
    });

    return this.getSourceDetail(created.id);
  }

  async updateSource(
    id: string,
    rawBody: Record<string, unknown>,
    actor: RadarActorContext,
  ): Promise<RadarSourceDetailResult> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_NOT_FOUND',
        message: 'Fonte do Radar não encontrada.',
        statusCode: 404,
      });
    }

    if (existing.status === 'ARCHIVED') {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_ARCHIVED',
        message:
          'Fontes arquivadas não podem ser editadas diretamente. Restaure para rascunho primeiro.',
        statusCode: 409,
      });
    }

    const name = asTrimmedString(rawBody.name) ?? existing.name;
    const organization = asTrimmedString(rawBody.organization) ?? existing.organization;
    const category = (asEnum(rawBody.category, RADAR_SOURCE_CATEGORIES, 'category', false) ??
      existing.category) as RadarSourceCategory;
    const language = asTrimmedString(rawBody.language) ?? existing.language;
    const topics = asStringArray(rawBody.topics) ?? [...existing.topics];
    const rawDomains = asStringArray(rawBody.approvedDomains) ?? [...existing.approvedDomains];
    const rawEndpoints = asStringArray(rawBody.approvedEndpoints) ?? [
      ...existing.approvedEndpoints,
    ];
    const sourceType = (asEnum(rawBody.sourceType, RADAR_SOURCE_TYPES, 'sourceType', false) ??
      existing.sourceType) as RadarSourceType;
    const independence = (asEnum(
      rawBody.independence,
      RADAR_SOURCE_INDEPENDENCES,
      'independence',
      false,
    ) ?? existing.independence) as RadarSourceIndependence;
    const fetchFormat = (asEnum(
      rawBody.fetchFormat,
      RADAR_SOURCE_FETCH_FORMATS,
      'fetchFormat',
      false,
    ) ?? existing.fetchFormat) as RadarSourceFetchFormat;

    const fetchIntervalMinutes =
      typeof rawBody.fetchIntervalMinutes === 'number'
        ? rawBody.fetchIntervalMinutes
        : existing.fetchIntervalMinutes;
    const maxItemsPerRun =
      typeof rawBody.maxItemsPerRun === 'number' ? rawBody.maxItemsPerRun : existing.maxItemsPerRun;
    const maxRequestsPerHour =
      typeof rawBody.maxRequestsPerHour === 'number'
        ? rawBody.maxRequestsPerHour
        : existing.maxRequestsPerHour;

    const ownerUserId =
      rawBody.ownerUserId === undefined
        ? existing.ownerUserId
        : (asNullableString(rawBody.ownerUserId) ?? null);
    const rightsVerificationRef =
      rawBody.rightsVerificationRef === undefined
        ? existing.rightsVerificationRef
        : (asNullableString(rawBody.rightsVerificationRef) ?? null);
    const rightsNotes =
      rawBody.rightsNotes === undefined
        ? existing.rightsNotes
        : (asNullableString(rawBody.rightsNotes) ?? null);

    const rights = parseRightsPolicy(rawBody.rights, existing.rights);
    const reason = asNullableString(rawBody.reason) ?? null;

    const issues = validateRadarSourceFields({
      slug: existing.slug,
      name,
      organization,
      language,
      topics,
      approvedDomains: rawDomains,
      approvedEndpoints: rawEndpoints,
      fetchIntervalMinutes,
      maxItemsPerRun,
      maxRequestsPerHour,
      rightsVerificationRef,
    });

    if (issues.length > 0) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para atualização da fonte do Radar.',
        statusCode: 400,
        details: issues,
      });
    }

    const { domains, endpoints } = dedupeDomainsAndEndpoints(rawDomains, rawEndpoints);
    const rightsModified =
      hasRightsChanged(existing.rights, rights) ||
      rightsVerificationRef !== existing.rightsVerificationRef;

    const candidate: RadarSource = {
      ...existing,
      name,
      organization,
      category,
      language,
      topics: [...new Set(topics.map((t) => t.toLowerCase()))],
      approvedDomains: domains,
      approvedEndpoints: endpoints,
      sourceType,
      independence,
      fetchFormat,
      fetchIntervalMinutes,
      maxItemsPerRun,
      maxRequestsPerHour,
      ownerUserId,
      rightsVerificationRef,
      rightsNotes,
      rights,
    };

    if (existing.status === 'APPROVED') {
      const approvalIssues = validateApprovalReadiness(candidate);
      if (approvalIssues.length > 0) {
        throw new ApiDomainError({
          code: 'RADAR_SOURCE_APPROVAL_INVARIANT_VIOLATION',
          message:
            'Fonte aprovada não pode perder requisitos obrigatórios ou permissões essenciais. Pause a fonte antes de remover essas informações.',
          statusCode: 400,
          details: approvalIssues,
        });
      }
    }

    const nowIso = new Date().toISOString();
    await this.repo.updateSource({
      id: existing.id,
      name: candidate.name,
      organization: candidate.organization,
      category: candidate.category,
      language: candidate.language,
      topics: candidate.topics,
      approvedDomains: candidate.approvedDomains,
      approvedEndpoints: candidate.approvedEndpoints,
      sourceType: candidate.sourceType,
      independence: candidate.independence,
      fetchFormat: candidate.fetchFormat,
      fetchIntervalMinutes: candidate.fetchIntervalMinutes,
      maxItemsPerRun: candidate.maxItemsPerRun,
      maxRequestsPerHour: candidate.maxRequestsPerHour,
      ownerUserId: candidate.ownerUserId,
      rightsReviewedAt: rightsModified ? nowIso : existing.rightsReviewedAt,
      rightsReviewedById: rightsModified ? actor.userId : existing.rightsReviewedById,
      rightsVerificationRef: candidate.rightsVerificationRef,
      rightsNotes: candidate.rightsNotes,
      rights: candidate.rights,
      actorUserId: actor.userId,
      auditAction: rightsModified ? 'RIGHTS_UPDATED' : 'UPDATED',
      reason,
      requestId: actor.requestId ?? null,
      snapshotJson: {
        approvedDomains: candidate.approvedDomains,
        approvedEndpoints: candidate.approvedEndpoints,
        fetchIntervalMinutes: candidate.fetchIntervalMinutes,
        rights: candidate.rights,
        rightsVerificationRef: candidate.rightsVerificationRef,
      },
    });

    return this.getSourceDetail(existing.id);
  }

  async transitionSourceStatus(
    id: string,
    action: RadarGovernanceAction,
    rawBody: Record<string, unknown>,
    actor: RadarActorContext,
  ): Promise<RadarSourceDetailResult> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_NOT_FOUND',
        message: 'Fonte do Radar não encontrada.',
        statusCode: 404,
      });
    }

    const rule = resolveRadarTransition(existing.status, action);
    if (!rule) {
      throw new ApiDomainError({
        code: 'RADAR_SOURCE_INVALID_TRANSITION',
        message: `Transição "${action}" não permitida a partir do estado "${existing.status}".`,
        statusCode: 409,
      });
    }

    const reason = asNullableString(rawBody.reason) ?? null;
    if (rule.requiresReason && (!reason || reason.length < 3)) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: 'Informe um motivo com pelo menos 3 caracteres para esta operação.',
        statusCode: 400,
        details: [{ field: 'reason', message: 'Motivo obrigatório (mínimo 3 caracteres).' }],
      });
    }

    if (rule.toStatus === 'APPROVED') {
      const readinessIssues = validateApprovalReadiness(existing);
      if (readinessIssues.length > 0) {
        throw new ApiDomainError({
          code: 'RADAR_SOURCE_NOT_READY_FOR_APPROVAL',
          message:
            'A fonte não cumpre todos os requisitos de governança e direitos para ser aprovada.',
          statusCode: 400,
          details: readinessIssues,
        });
      }
    }

    if (existing.status === 'ARCHIVED' && rule.toStatus === 'DRAFT') {
      const activeCount = await this.repo.countNonArchivedSources();
      if (activeCount >= MAX_RADAR_SOURCES) {
        throw new ApiDomainError({
          code: 'RADAR_SOURCE_CAPACITY_REACHED',
          message: `Capacidade máxima de ${MAX_RADAR_SOURCES} fontes atingida.`,
          statusCode: 409,
        });
      }
    }

    const nowIso = new Date().toISOString();
    await this.repo.transitionStatus({
      id: existing.id,
      fromStatus: existing.status,
      toStatus: rule.toStatus,
      auditAction: rule.auditAction,
      actorUserId: actor.userId,
      reason,
      requestId: actor.requestId ?? null,
      ...(rule.toStatus === 'APPROVED'
        ? { rightsReviewedAt: nowIso, rightsReviewedById: actor.userId }
        : {}),
      snapshotJson: {
        action,
        fromStatus: existing.status,
        toStatus: rule.toStatus,
        rights: existing.rights,
        rightsVerificationRef: existing.rightsVerificationRef,
      },
    });

    return this.getSourceDetail(existing.id);
  }
}
