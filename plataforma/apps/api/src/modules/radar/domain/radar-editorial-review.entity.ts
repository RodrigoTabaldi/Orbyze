import { sanitizeEditorialUrl } from '../../editorial/domain/tiptap-document.js';
import type { RadarRightsDecision, RadarSourceStatus } from './radar-source.entity.js';

export const RADAR_EDITORIAL_PITCH_STATUSES = [
  'PENDING_REVIEW',
  'NEEDS_REPORTING',
  'APPROVED_FOR_EDITING',
  'REJECTED',
  'PUBLISHED',
  'WITHDRAWN',
] as const;
export type RadarEditorialPitchStatus = (typeof RADAR_EDITORIAL_PITCH_STATUSES)[number];

export const RADAR_PITCH_AUDIT_ACTIONS = [
  'OPENED',
  'DRAFT_SAVED',
  'REPORTING_REQUESTED',
  'APPROVED',
  'REJECTED',
  'PUBLISHED',
  'CORRECTED',
  'WITHDRAWN',
] as const;
export type RadarPitchAuditAction = (typeof RADAR_PITCH_AUDIT_ACTIONS)[number];

export interface RadarPitchEvidence {
  readonly label: string;
  readonly url: string;
  readonly accessedAt: string | null;
}

export interface RadarPitchSourceRightsSnapshot {
  readonly sourceId: string;
  readonly sourceSlug: string;
  readonly sourceName: string;
  readonly organization: string;
  readonly sourceStatus: RadarSourceStatus;
  readonly isDemo: boolean;
  readonly allowCollect: RadarRightsDecision;
  readonly allowStore: RadarRightsDecision;
  readonly allowSendToAi: RadarRightsDecision;
  readonly allowSummarize: RadarRightsDecision;
  readonly allowTranslate: RadarRightsDecision;
  readonly allowExcerptDisplay: RadarRightsDecision;
  readonly allowImageUse: RadarRightsDecision;
  readonly rightsVerificationRef: string | null;
  readonly rightsReviewedAt: string | null;
}

export interface RadarPitchTriageSnapshot {
  readonly triageId: string | null;
  readonly clusterId: string | null;
  readonly clusterKey: string | null;
  readonly clusterTitle: string | null;
  readonly clusterItemCount: number;
  readonly clusterDistinctSourceCount: number;
  readonly rulesVersion: string | null;
  readonly decision: string | null;
  readonly metadataSufficiency: 'SUFFICIENT' | 'METADATA_ONLY' | 'INSUFFICIENT' | null;
  readonly missingDataFlags: readonly string[];
  readonly totalScore: number | null;
  readonly relevanceScore: number | null;
  readonly impactScore: number | null;
  readonly recencyScore: number | null;
  readonly reportingQualityScore: number | null;
  readonly audienceInterestScore: number | null;
  readonly scoreBreakdownJson: Record<string, unknown>;
  readonly scoreRationale: string | null;
  readonly aiStatus: string | null;
  readonly aiModelVersion: string | null;
  readonly aiPromptVersion: string | null;
  readonly aiDraftJson: Record<string, unknown> | null;
  readonly aiLimitationReason: string | null;
}

export interface RadarPitchAuditEvent {
  readonly id: string;
  readonly pitchId: string;
  readonly actorUserId: string | null;
  readonly actorName: string | null;
  readonly action: RadarPitchAuditAction;
  readonly fromStatus: RadarEditorialPitchStatus | null;
  readonly toStatus: RadarEditorialPitchStatus;
  readonly reason: string | null;
  readonly requestId: string | null;
  readonly snapshotJson: Record<string, unknown>;
  readonly createdAt: string;
}

export interface RadarEditorialPitch {
  readonly id: string;
  readonly collectedItemId: string;
  readonly sourceId: string;
  readonly contentId: string | null;
  readonly contentSlug: string | null;
  readonly contentStatus: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | null;
  readonly contentVersion: number | null;
  readonly status: RadarEditorialPitchStatus;
  readonly version: number;
  readonly title: string;
  readonly slug: string;
  readonly summary: string | null;
  readonly topicSlug: string | null;
  readonly bodyMarkdown: string;
  readonly evidences: readonly RadarPitchEvidence[];
  readonly editorialNotes: string | null;
  readonly decisionReason: string | null;
  readonly aiUsed: boolean;
  readonly aiModelVersion: string | null;
  readonly aiPromptVersion: string | null;
  readonly humanReviewed: boolean;
  readonly reviewedByUserId: string | null;
  readonly reviewedAt: string | null;
  readonly publishedAt: string | null;
  readonly withdrawnAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly collectedItem: {
    readonly id: string;
    readonly title: string;
    readonly canonicalUrl: string;
    readonly externalId: string;
    readonly publishedAtSource: string | null;
    readonly status: string;
    readonly firstCollectedAt: string;
    readonly lastSeenAt: string;
    readonly imageUrl?: string | null;
  };
  readonly sourceRights: RadarPitchSourceRightsSnapshot;
  readonly triage: RadarPitchTriageSnapshot;
}

export interface EditorialPublicationEligibility {
  readonly eligible: boolean;
  readonly blockers: readonly string[];
}

export function evaluatePitchPublicationEligibility(input: {
  readonly title: string;
  readonly slug: string;
  readonly summary: string | null;
  readonly bodyMarkdown: string;
  readonly evidences: readonly RadarPitchEvidence[];
  readonly aiUsed: boolean;
  readonly humanReviewed: boolean;
  readonly sourceRights: RadarPitchSourceRightsSnapshot;
  readonly triage: RadarPitchTriageSnapshot;
}): EditorialPublicationEligibility {
  const blockers: string[] = [];

  if (input.sourceRights.isDemo) {
    blockers.push('Fonte de demonstração não pode ser publicada.');
  }
  if (input.sourceRights.sourceStatus !== 'APPROVED') {
    blockers.push('A fonte associada precisa estar com status APPROVED.');
  }
  if (input.sourceRights.allowCollect !== 'ALLOWED') {
    blockers.push('Direito de coleta (allowCollect) ausente ou negado.');
  }
  if (input.sourceRights.allowStore !== 'ALLOWED') {
    blockers.push('Direito de armazenamento (allowStore) ausente ou negado.');
  }
  if (input.aiUsed && input.sourceRights.allowSendToAi !== 'ALLOWED') {
    blockers.push('Uso de IA registrado sem permissão allowSendToAi=ALLOWED na fonte.');
  }
  if (input.triage.metadataSufficiency === 'INSUFFICIENT') {
    blockers.push('Triagem marcou os dados como insuficientes (INSUFFICIENT); solicite apuração.');
  }
  if (input.triage.aiLimitationReason && input.bodyMarkdown.trim().length < 80) {
    blockers.push(
      'Dados insuficientes registrados na triagem; complemente a apuração antes de publicar.',
    );
  }
  if (input.title.trim().length < 5) {
    blockers.push('Título editorial deve ter ao menos 5 caracteres.');
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug.trim())) {
    blockers.push('Slug editorial inválido (use minúsculas, números e hífens).');
  }
  if (!input.summary || input.summary.trim().length < 15) {
    blockers.push('Síntese editorial deve ter ao menos 15 caracteres.');
  }
  if (input.bodyMarkdown.trim().length < 40) {
    blockers.push('Texto editorial deve ter ao menos 40 caracteres antes da publicação.');
  }
  if (input.evidences.length === 0) {
    blockers.push('Inclua ao menos uma evidência/fonte verificável com URL válida.');
  }
  if (!input.humanReviewed) {
    blockers.push('Aprovação humana explícita é obrigatória antes da publicação.');
  }

  return {
    eligible: blockers.length === 0,
    blockers,
  };
}

export function normalizePitchEvidences(raw: unknown): {
  evidences: RadarPitchEvidence[];
  invalidUrls: string[];
} {
  if (!Array.isArray(raw)) {
    return { evidences: [], invalidUrls: [] };
  }

  const evidences: RadarPitchEvidence[] = [];
  const invalidUrls: string[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      continue;
    }
    const obj = item as Record<string, unknown>;
    const label = typeof obj.label === 'string' ? obj.label.trim() : '';
    const rawUrl = typeof obj.url === 'string' ? obj.url.trim() : '';
    const accessedAt =
      typeof obj.accessedAt === 'string' && obj.accessedAt.trim().length > 0
        ? obj.accessedAt.trim()
        : null;

    if (!rawUrl) {
      continue;
    }

    const safeUrl = sanitizeEditorialUrl(rawUrl, { allowRelative: false });
    if (!safeUrl) {
      invalidUrls.push(rawUrl);
      continue;
    }

    evidences.push({
      label: label || safeUrl,
      url: safeUrl,
      accessedAt,
    });
  }

  return { evidences, invalidUrls };
}

export function slugifyPitchTitle(title: string, fallbackId: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
    .replace(/-+$/g, '');

  if (base.length >= 3) {
    return base;
  }

  const suffix =
    fallbackId
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(-8) || 'pauta';
  return `pauta-${suffix}`;
}
