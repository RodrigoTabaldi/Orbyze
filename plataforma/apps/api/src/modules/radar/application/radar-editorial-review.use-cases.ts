import { ApiDomainError, type ApiFieldError } from '../../../common/api-error.js';
import {
  RADAR_EDITORIAL_PITCH_STATUSES,
  evaluatePitchPublicationEligibility,
  normalizePitchEvidences,
  type RadarEditorialPitch,
  type RadarEditorialPitchStatus,
  type RadarPitchAuditEvent,
  type RadarPitchEvidence,
} from '../domain/radar-editorial-review.entity.js';
import { canTransitionPitchStatus } from '../domain/radar-editorial-review-state-machine.js';
import type {
  ListRadarPitchesFilter,
  RadarEditorialContentPort,
  RadarEditorialReviewRepository,
} from './radar-editorial-review.port.js';

export interface RadarEditorialActor {
  readonly userId: string;
  readonly displayName: string;
  readonly requestId: string | null;
}

export interface RadarPitchDetailView {
  readonly pitch: RadarEditorialPitch;
  readonly eligibility: {
    readonly eligible: boolean;
    readonly blockers: readonly string[];
  };
  readonly auditEvents: readonly RadarPitchAuditEvent[];
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asTrimmedString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function asNullableString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asPositiveInt(value: unknown): number | null {
  if (value === undefined || value === null) {
    return null;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
}

export class RadarEditorialReviewUseCases {
  constructor(
    private readonly repository: RadarEditorialReviewRepository,
    private readonly contentPort: RadarEditorialContentPort,
  ) {}

  async listPitches(rawQuery: Record<string, unknown>): Promise<RadarEditorialPitch[]> {
    const statusRaw = asTrimmedString(rawQuery.status).toUpperCase();
    const status = (RADAR_EDITORIAL_PITCH_STATUSES as readonly string[]).includes(statusRaw)
      ? (statusRaw as RadarEditorialPitchStatus)
      : undefined;

    const sourceId = asNullableString(rawQuery.sourceId) ?? undefined;
    const q = asNullableString(rawQuery.q) ?? undefined;

    let aiUsed: boolean | undefined;
    if (rawQuery.aiUsed === 'true' || rawQuery.aiUsed === true) {
      aiUsed = true;
    } else if (rawQuery.aiUsed === 'false' || rawQuery.aiUsed === false) {
      aiUsed = false;
    }

    const parsedLimit = Number(rawQuery.limit);
    const limit =
      Number.isInteger(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 100 ? parsedLimit : 50;

    const filter: ListRadarPitchesFilter = {
      status,
      sourceId,
      aiUsed,
      q,
      limit,
    };

    return this.repository.listPitches(filter);
  }

  async getPitchDetail(id: string, actor: RadarEditorialActor): Promise<RadarPitchDetailView> {
    let pitch = await this.repository.findPitchByIdOrItemId(id);
    if (!pitch) {
      pitch = await this.repository.ensurePitchForCollectedItem(id, actor.userId, actor.requestId);
    }
    if (!pitch) {
      throw new ApiDomainError({
        code: 'NOT_FOUND',
        message: 'Pauta editorial do Radar não encontrada.',
        statusCode: 404,
      });
    }

    const auditEvents = await this.repository.listAuditEvents(pitch.id);
    const eligibility = evaluatePitchPublicationEligibility({
      title: pitch.title,
      slug: pitch.slug,
      summary: pitch.summary,
      bodyMarkdown: pitch.bodyMarkdown,
      evidences: pitch.evidences,
      aiUsed: pitch.aiUsed,
      humanReviewed: true,
      sourceRights: pitch.sourceRights,
      triage: pitch.triage,
    });

    return {
      pitch,
      eligibility,
      auditEvents,
    };
  }

  private async resolveMutablePitch(
    id: string,
    actor: RadarEditorialActor,
  ): Promise<RadarEditorialPitch> {
    let pitch = await this.repository.findPitchByIdOrItemId(id);
    if (!pitch) {
      pitch = await this.repository.ensurePitchForCollectedItem(id, actor.userId, actor.requestId);
    }
    if (!pitch) {
      throw new ApiDomainError({
        code: 'NOT_FOUND',
        message: 'Pauta editorial do Radar não encontrada.',
        statusCode: 404,
      });
    }
    return pitch;
  }

  private parseDraftFields(
    rawBody: Record<string, unknown>,
    current: RadarEditorialPitch,
  ): {
    expectedVersion: number;
    title: string;
    slug: string;
    summary: string | null;
    topicSlug: string | null;
    bodyMarkdown: string;
    evidences: RadarPitchEvidence[];
    editorialNotes: string | null;
  } {
    const errors: ApiFieldError[] = [];
    const expectedVersion = asPositiveInt(rawBody.expectedVersion) ?? current.version;
    if (expectedVersion !== current.version) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: 'A pauta foi atualizada por outro editor. Recarregue antes de salvar novamente.',
        statusCode: 409,
        details: [{ field: 'expectedVersion', message: `Versão atual é ${current.version}.` }],
      });
    }

    const title = rawBody.title !== undefined ? asTrimmedString(rawBody.title) : current.title;
    if (title.length < 5 || title.length > 240) {
      errors.push({
        field: 'title',
        message: 'Título deve ter entre 5 e 240 caracteres.',
      });
    }

    const slug =
      rawBody.slug !== undefined ? asTrimmedString(rawBody.slug).toLowerCase() : current.slug;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      errors.push({
        field: 'slug',
        message: 'Slug inválido. Use letras minúsculas, números e hífens.',
      });
    }

    const summary =
      rawBody.summary !== undefined ? asNullableString(rawBody.summary) : current.summary;
    const topicSlug =
      rawBody.topicSlug !== undefined ? asNullableString(rawBody.topicSlug) : current.topicSlug;
    const bodyMarkdown =
      rawBody.bodyMarkdown !== undefined
        ? asTrimmedString(rawBody.bodyMarkdown)
        : current.bodyMarkdown;
    const editorialNotes =
      rawBody.editorialNotes !== undefined
        ? asNullableString(rawBody.editorialNotes)
        : current.editorialNotes;

    let evidences = [...current.evidences];
    if (rawBody.evidences !== undefined) {
      const normalized = normalizePitchEvidences(rawBody.evidences);
      if (normalized.invalidUrls.length > 0) {
        errors.push({
          field: 'evidences',
          message: 'Todas as evidências devem usar URLs http:// ou https:// válidas.',
        });
      }
      evidences = normalized.evidences;
    }

    if (errors.length > 0) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Dados editoriais inválidos.',
        statusCode: 400,
        details: errors,
      });
    }

    return {
      expectedVersion,
      title,
      slug,
      summary,
      topicSlug,
      bodyMarkdown,
      evidences,
      editorialNotes,
    };
  }

  async saveDraft(
    id: string,
    rawBody: Record<string, unknown>,
    actor: RadarEditorialActor,
  ): Promise<RadarPitchDetailView> {
    const body = asObject(rawBody);
    const current = await this.resolveMutablePitch(id, actor);
    const transition = canTransitionPitchStatus(current.status, 'DRAFT_SAVED');
    if (!transition) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: `Não é possível salvar rascunho no status ${current.status}. Use correção para itens publicados.`,
        statusCode: 409,
      });
    }

    const parsed = this.parseDraftFields(body, current);
    let contentId = current.contentId;

    if (contentId) {
      const linked = await this.contentPort.upsertArticleDraft({
        existingContentId: contentId,
        slug: parsed.slug,
        title: parsed.title,
        summary: parsed.summary,
        topicSlug: parsed.topicSlug,
        bodyMarkdown: parsed.bodyMarkdown,
        sources: parsed.evidences,
        actor: { id: actor.userId, displayName: actor.displayName },
        comment: asNullableString(body.reason) ?? 'Rascunho editorial atualizado via Radar.',
      });
      contentId = linked.contentId;
    }

    await this.repository.savePitchDraft({
      pitchId: current.id,
      expectedVersion: parsed.expectedVersion,
      title: parsed.title,
      slug: parsed.slug,
      summary: parsed.summary,
      topicSlug: parsed.topicSlug,
      bodyMarkdown: parsed.bodyMarkdown,
      evidences: parsed.evidences,
      editorialNotes: parsed.editorialNotes,
      contentId,
      nextStatus: current.status === 'REJECTED' ? 'PENDING_REVIEW' : current.status,
      humanReviewed: current.humanReviewed,
      reviewedByUserId: current.reviewedByUserId,
      reviewedAt: current.reviewedAt,
      actorUserId: actor.userId,
      actorName: actor.displayName,
      auditAction: 'DRAFT_SAVED',
      reason: asNullableString(body.reason),
      requestId: actor.requestId,
      snapshotJson: {
        title: parsed.title,
        slug: parsed.slug,
        topicSlug: parsed.topicSlug,
        evidenceCount: parsed.evidences.length,
      },
    });

    return this.getPitchDetail(current.id, actor);
  }

  async requestReporting(
    id: string,
    rawBody: Record<string, unknown>,
    actor: RadarEditorialActor,
  ): Promise<RadarPitchDetailView> {
    const body = asObject(rawBody);
    const current = await this.resolveMutablePitch(id, actor);
    const expectedVersion = asPositiveInt(body.expectedVersion) ?? current.version;
    if (expectedVersion !== current.version) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: 'Conflito de versão ao solicitar apuração. Recarregue a pauta.',
        statusCode: 409,
      });
    }

    const transition = canTransitionPitchStatus(current.status, 'REPORTING_REQUESTED');
    if (!transition) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: `Não é possível pedir apuração no status ${current.status}.`,
        statusCode: 409,
      });
    }

    const reason = asTrimmedString(body.reason);
    if (reason.length < 3 || reason.length > 400) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe o motivo do pedido de apuração (entre 3 e 400 caracteres).',
        statusCode: 400,
        details: [{ field: 'reason', message: 'Justificativa obrigatória.' }],
      });
    }

    await this.repository.transitionPitch({
      pitchId: current.id,
      expectedVersion,
      fromStatus: current.status,
      toStatus: transition.toStatus,
      auditAction: 'REPORTING_REQUESTED',
      humanReviewed: true,
      reviewedByUserId: actor.userId,
      reviewedAt: new Date().toISOString(),
      decisionReason: reason,
      actorUserId: actor.userId,
      actorName: actor.displayName,
      requestId: actor.requestId,
      snapshotJson: { reason },
    });

    return this.getPitchDetail(current.id, actor);
  }

  async rejectPitch(
    id: string,
    rawBody: Record<string, unknown>,
    actor: RadarEditorialActor,
  ): Promise<RadarPitchDetailView> {
    const body = asObject(rawBody);
    const current = await this.resolveMutablePitch(id, actor);
    const expectedVersion = asPositiveInt(body.expectedVersion) ?? current.version;
    if (expectedVersion !== current.version) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: 'Conflito de versão ao rejeitar pauta. Recarregue a pauta.',
        statusCode: 409,
      });
    }

    const transition = canTransitionPitchStatus(current.status, 'REJECTED');
    if (!transition) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: `Não é possível rejeitar pauta no status ${current.status}.`,
        statusCode: 409,
      });
    }

    const reason = asTrimmedString(body.reason);
    if (reason.length < 3 || reason.length > 400) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe a justificativa da rejeição (entre 3 e 400 caracteres).',
        statusCode: 400,
        details: [{ field: 'reason', message: 'Justificativa obrigatória.' }],
      });
    }

    await this.repository.transitionPitch({
      pitchId: current.id,
      expectedVersion,
      fromStatus: current.status,
      toStatus: transition.toStatus,
      auditAction: 'REJECTED',
      humanReviewed: true,
      reviewedByUserId: actor.userId,
      reviewedAt: new Date().toISOString(),
      decisionReason: reason,
      actorUserId: actor.userId,
      actorName: actor.displayName,
      requestId: actor.requestId,
      snapshotJson: { reason },
    });

    return this.getPitchDetail(current.id, actor);
  }

  async approvePitch(
    id: string,
    rawBody: Record<string, unknown>,
    actor: RadarEditorialActor,
  ): Promise<RadarPitchDetailView> {
    const body = asObject(rawBody);
    const current = await this.resolveMutablePitch(id, actor);
    const transition = canTransitionPitchStatus(current.status, 'APPROVED');
    if (!transition) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: `Não é possível aprovar pauta no status ${current.status}.`,
        statusCode: 409,
      });
    }

    const parsed = this.parseDraftFields(body, current);
    const eligibility = evaluatePitchPublicationEligibility({
      title: parsed.title,
      slug: parsed.slug,
      summary: parsed.summary,
      bodyMarkdown: parsed.bodyMarkdown,
      evidences: parsed.evidences,
      aiUsed: current.aiUsed,
      humanReviewed: true,
      sourceRights: current.sourceRights,
      triage: current.triage,
    });

    if (!eligibility.eligible) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: `Pauta bloqueada para aprovação editorial: ${eligibility.blockers[0]}`,
        statusCode: 409,
        details: eligibility.blockers.map((msg) => ({ field: 'eligibility', message: msg })),
      });
    }

    const imageUrl = current.collectedItem.imageUrl ?? null;
    const imageAuthorized = Boolean(imageUrl && current.sourceRights.allowImageUse === 'ALLOWED');
    const linked = await this.contentPort.upsertArticleDraft({
      existingContentId: current.contentId,
      slug: parsed.slug,
      title: parsed.title,
      summary: parsed.summary,
      topicSlug: parsed.topicSlug,
      bodyMarkdown: parsed.bodyMarkdown,
      sources: parsed.evidences,
      imageUrl,
      imageAlt: parsed.title,
      imageAuthorized,
      actor: { id: actor.userId, displayName: actor.displayName },
      comment: asNullableString(body.reason) ?? 'Pauta aprovada para edição no Radar.',
    });

    await this.repository.savePitchDraft({
      pitchId: current.id,
      expectedVersion: parsed.expectedVersion,
      title: parsed.title,
      slug: parsed.slug,
      summary: parsed.summary,
      topicSlug: parsed.topicSlug,
      bodyMarkdown: parsed.bodyMarkdown,
      evidences: parsed.evidences,
      editorialNotes: parsed.editorialNotes,
      contentId: linked.contentId,
      nextStatus: 'APPROVED_FOR_EDITING',
      humanReviewed: true,
      reviewedByUserId: actor.userId,
      reviewedAt: new Date().toISOString(),
      actorUserId: actor.userId,
      actorName: actor.displayName,
      auditAction: 'APPROVED',
      reason: asNullableString(body.reason),
      requestId: actor.requestId,
      snapshotJson: {
        contentId: linked.contentId,
        slug: linked.slug,
      },
    });

    return this.getPitchDetail(current.id, actor);
  }

  async publishPitch(
    id: string,
    rawBody: Record<string, unknown>,
    actor: RadarEditorialActor,
  ): Promise<RadarPitchDetailView> {
    const body = asObject(rawBody);
    const current = await this.resolveMutablePitch(id, actor);
    const transition = canTransitionPitchStatus(current.status, 'PUBLISHED');
    if (!transition) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: `Não é possível publicar pauta no status ${current.status}.`,
        statusCode: 409,
      });
    }

    if (body.humanApproved !== true && !current.humanReviewed) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Publicação exige confirmação explícita de revisão humana (humanApproved=true).',
        statusCode: 400,
        details: [{ field: 'humanApproved', message: 'Confirmação humana obrigatória.' }],
      });
    }

    const parsed = this.parseDraftFields(body, current);
    const eligibility = evaluatePitchPublicationEligibility({
      title: parsed.title,
      slug: parsed.slug,
      summary: parsed.summary,
      bodyMarkdown: parsed.bodyMarkdown,
      evidences: parsed.evidences,
      aiUsed: current.aiUsed,
      humanReviewed: true,
      sourceRights: current.sourceRights,
      triage: current.triage,
    });

    if (!eligibility.eligible) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: `Publicação bloqueada: ${eligibility.blockers[0]}`,
        statusCode: 409,
        details: eligibility.blockers.map((msg) => ({ field: 'eligibility', message: msg })),
      });
    }

    const nowIso = new Date().toISOString();
    const imageUrl = current.collectedItem.imageUrl ?? null;
    const imageAuthorized = Boolean(imageUrl && current.sourceRights.allowImageUse === 'ALLOWED');
    const published = await this.contentPort.publishArticle({
      existingContentId: current.contentId,
      slug: parsed.slug,
      title: parsed.title,
      summary: parsed.summary,
      topicSlug: parsed.topicSlug,
      bodyMarkdown: parsed.bodyMarkdown,
      sources: parsed.evidences,
      imageUrl,
      imageAlt: parsed.title,
      imageAuthorized,
      actor: { id: actor.userId, displayName: actor.displayName },
      comment: asNullableString(body.reason) ?? 'Publicação aprovada no fluxo editorial do Radar.',
    });

    await this.repository.savePitchDraft({
      pitchId: current.id,
      expectedVersion: parsed.expectedVersion,
      title: parsed.title,
      slug: published.slug,
      summary: parsed.summary,
      topicSlug: parsed.topicSlug,
      bodyMarkdown: parsed.bodyMarkdown,
      evidences: parsed.evidences,
      editorialNotes: parsed.editorialNotes,
      contentId: published.contentId,
      nextStatus: 'PUBLISHED',
      humanReviewed: true,
      reviewedByUserId: actor.userId,
      reviewedAt: current.reviewedAt ?? nowIso,
      actorUserId: actor.userId,
      actorName: actor.displayName,
      auditAction: 'PUBLISHED',
      reason: asNullableString(body.reason),
      requestId: actor.requestId,
      snapshotJson: {
        contentId: published.contentId,
        slug: published.slug,
        version: published.version,
        eventId: published.eventId,
      },
    });

    return this.getPitchDetail(current.id, actor);
  }

  async correctPublishedPitch(
    id: string,
    rawBody: Record<string, unknown>,
    actor: RadarEditorialActor,
  ): Promise<RadarPitchDetailView> {
    const body = asObject(rawBody);
    const current = await this.resolveMutablePitch(id, actor);
    const transition = canTransitionPitchStatus(current.status, 'CORRECTED');
    if (!transition || !current.contentId) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: 'Apenas pautas já publicadas com conteúdo vinculado podem receber correção.',
        statusCode: 409,
      });
    }

    const reason = asTrimmedString(body.reason);
    if (reason.length < 3 || reason.length > 400) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe a justificativa da correção (entre 3 e 400 caracteres).',
        statusCode: 400,
        details: [{ field: 'reason', message: 'Justificativa de correção obrigatória.' }],
      });
    }

    const parsed = this.parseDraftFields(body, current);
    const eligibility = evaluatePitchPublicationEligibility({
      title: parsed.title,
      slug: parsed.slug,
      summary: parsed.summary,
      bodyMarkdown: parsed.bodyMarkdown,
      evidences: parsed.evidences,
      aiUsed: current.aiUsed,
      humanReviewed: true,
      sourceRights: current.sourceRights,
      triage: current.triage,
    });

    if (!eligibility.eligible) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: `Correção bloqueada: ${eligibility.blockers[0]}`,
        statusCode: 409,
        details: eligibility.blockers.map((msg) => ({ field: 'eligibility', message: msg })),
      });
    }

    const imageUrl = current.collectedItem.imageUrl ?? null;
    const imageAuthorized = Boolean(imageUrl && current.sourceRights.allowImageUse === 'ALLOWED');
    const published = await this.contentPort.publishArticle({
      existingContentId: current.contentId,
      slug: parsed.slug,
      title: parsed.title,
      summary: parsed.summary,
      topicSlug: parsed.topicSlug,
      bodyMarkdown: parsed.bodyMarkdown,
      sources: parsed.evidences,
      imageUrl,
      imageAlt: parsed.title,
      imageAuthorized,
      actor: { id: actor.userId, displayName: actor.displayName },
      comment: `Correção editorial: ${reason}`,
    });

    await this.repository.savePitchDraft({
      pitchId: current.id,
      expectedVersion: parsed.expectedVersion,
      title: parsed.title,
      slug: published.slug,
      summary: parsed.summary,
      topicSlug: parsed.topicSlug,
      bodyMarkdown: parsed.bodyMarkdown,
      evidences: parsed.evidences,
      editorialNotes: parsed.editorialNotes,
      contentId: published.contentId,
      nextStatus: 'PUBLISHED',
      humanReviewed: true,
      reviewedByUserId: actor.userId,
      reviewedAt: new Date().toISOString(),
      actorUserId: actor.userId,
      actorName: actor.displayName,
      auditAction: 'CORRECTED',
      reason,
      requestId: actor.requestId,
      snapshotJson: {
        contentId: published.contentId,
        slug: published.slug,
        version: published.version,
        eventId: published.eventId,
        reason,
      },
    });

    return this.getPitchDetail(current.id, actor);
  }

  async withdrawPitch(
    id: string,
    rawBody: Record<string, unknown>,
    actor: RadarEditorialActor,
  ): Promise<RadarPitchDetailView> {
    const body = asObject(rawBody);
    const current = await this.resolveMutablePitch(id, actor);
    const expectedVersion = asPositiveInt(body.expectedVersion) ?? current.version;
    if (expectedVersion !== current.version) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: 'Conflito de versão ao retirar pauta. Recarregue a pauta.',
        statusCode: 409,
      });
    }

    const transition = canTransitionPitchStatus(current.status, 'WITHDRAWN');
    if (!transition) {
      throw new ApiDomainError({
        code: 'CONFLICT',
        message: `Não é possível retirar ou arquivar pauta no status ${current.status}.`,
        statusCode: 409,
      });
    }

    const reason = asTrimmedString(body.reason);
    if (reason.length < 3 || reason.length > 400) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe a justificativa da retirada/arquivamento (entre 3 e 400 caracteres).',
        statusCode: 400,
        details: [{ field: 'reason', message: 'Justificativa obrigatória.' }],
      });
    }

    if (current.contentId) {
      const contentState = await this.contentPort.getContentState(current.contentId);
      if (contentState && contentState.status !== 'ARCHIVED') {
        await this.contentPort.archiveArticle({
          contentId: current.contentId,
          reason,
          actor: { id: actor.userId, displayName: actor.displayName },
        });
      }
    }

    await this.repository.transitionPitch({
      pitchId: current.id,
      expectedVersion,
      fromStatus: current.status,
      toStatus: 'WITHDRAWN',
      auditAction: 'WITHDRAWN',
      withdrawnAt: new Date().toISOString(),
      decisionReason: reason,
      actorUserId: actor.userId,
      actorName: actor.displayName,
      requestId: actor.requestId,
      snapshotJson: {
        contentId: current.contentId,
        reason,
      },
    });

    return this.getPitchDetail(current.id, actor);
  }

  async autoPublishReadyItems(
    input: { readonly sourceId?: string; readonly limit?: number } = {},
  ): Promise<{
    readonly evaluatedCount: number;
    readonly publishedCount: number;
    readonly skippedCount: number;
    readonly publishedContentIds: readonly string[];
  }> {
    const actorInfo = await this.repository.resolveAutoPublishActor?.();
    if (!actorInfo || !this.repository.listAutoPublishCandidateItemIds) {
      return {
        evaluatedCount: 0,
        publishedCount: 0,
        skippedCount: 0,
        publishedContentIds: [],
      };
    }

    const candidateIds = await this.repository.listAutoPublishCandidateItemIds({
      sourceId: input.sourceId,
      limit: input.limit ?? 50,
    });

    const actor: RadarEditorialActor = {
      userId: actorInfo.userId,
      displayName: actorInfo.displayName,
      requestId: 'radar-auto-publish',
    };

    const publishedContentIds: string[] = [];
    let skippedCount = 0;

    for (const itemId of candidateIds) {
      try {
        const pitch = await this.resolveMutablePitch(itemId, actor);
        if (
          pitch.status !== 'PENDING_REVIEW' ||
          pitch.sourceRights.isDemo ||
          pitch.sourceRights.sourceStatus !== 'APPROVED' ||
          pitch.sourceRights.allowCollect !== 'ALLOWED' ||
          pitch.sourceRights.allowStore !== 'ALLOWED' ||
          pitch.triage.decision !== 'READY_FOR_REVIEW'
        ) {
          skippedCount += 1;
          continue;
        }

        const title = pitch.title.trim().slice(0, 160);
        if (title.length < 5) {
          skippedCount += 1;
          continue;
        }
        const safeSlug =
          pitch.slug
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 72)
            .replace(/-+$/g, '') || `pauta-${pitch.collectedItemId.slice(-8)}`;

        const rawSummary = (pitch.summary ?? '').trim();
        const baseSummary = rawSummary.length >= 15 ? rawSummary : `${title} — notícia de tecnologia e IA.`;
        const summary = baseSummary.slice(0, 600);
        const rawBody =
          pitch.bodyMarkdown.trim().length >= 40
            ? pitch.bodyMarkdown.trim()
            : `${summary}\n\nFonte original: [${pitch.sourceRights.sourceName}](${pitch.collectedItem.canonicalUrl}).`;
        const bodyMarkdown =
          rawBody.split(/\s+/).length >= 6
            ? rawBody
            : `${rawBody}\n\nNotícia de tecnologia e inteligência artificial publicada no Radar Orbyze.`;
        const evidences =
          pitch.evidences.length > 0
            ? [...pitch.evidences]
            : [
                {
                  label: pitch.sourceRights.sourceName,
                  url: pitch.collectedItem.canonicalUrl,
                  accessedAt: pitch.collectedItem.firstCollectedAt,
                },
              ];

        const imageUrl = pitch.collectedItem.imageUrl ?? null;
        const imageAuthorized = Boolean(
          imageUrl && pitch.sourceRights.allowImageUse === 'ALLOWED',
        );

        const published = await this.contentPort.publishArticle({
          existingContentId: pitch.contentId,
          slug: safeSlug,
          title,
          summary,
          topicSlug: pitch.topicSlug,
          bodyMarkdown,
          sources: evidences,
          imageUrl,
          imageAlt: title,
          imageAuthorized,
          actor: { id: actor.userId, displayName: actor.displayName },
          comment: 'Publicação automática de notícia de tecnologia/IA.',
        });

        await this.repository.savePitchDraft({
          pitchId: pitch.id,
          expectedVersion: pitch.version,
          title,
          slug: published.slug,
          summary,
          topicSlug: pitch.topicSlug,
          bodyMarkdown,
          evidences,
          editorialNotes: pitch.editorialNotes,
          contentId: published.contentId,
          nextStatus: 'PUBLISHED',
          humanReviewed: false,
          reviewedByUserId: null,
          reviewedAt: null,
          actorUserId: actor.userId,
          actorName: actor.displayName,
          auditAction: 'PUBLISHED',
          reason: 'Publicação automática após triagem de tecnologia/IA.',
          requestId: actor.requestId,
          snapshotJson: {
            contentId: published.contentId,
            slug: published.slug,
            version: published.version,
            eventId: published.eventId,
            autoPublished: true,
          },
        });

        publishedContentIds.push(published.contentId);
      } catch {
        skippedCount += 1;
      }
    }

    return {
      evaluatedCount: candidateIds.length,
      publishedCount: publishedContentIds.length,
      skippedCount,
      publishedContentIds,
    };
  }
}
