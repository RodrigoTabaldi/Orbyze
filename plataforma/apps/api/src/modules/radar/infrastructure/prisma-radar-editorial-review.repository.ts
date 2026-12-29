import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ApiDomainError } from '../../../common/api-error.js';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  ListRadarPitchesFilter,
  RadarEditorialReviewRepository,
  TransitionPitchRecordInput,
  UpsertPitchDraftRecordInput,
} from '../application/radar-editorial-review.port.js';
import {
  normalizePitchEvidences,
  slugifyPitchTitle,
  type RadarEditorialPitch,
  type RadarEditorialPitchStatus,
  type RadarPitchAuditAction,
  type RadarPitchAuditEvent,
  type RadarPitchEvidence,
  type RadarPitchSourceRightsSnapshot,
  type RadarPitchTriageSnapshot,
} from '../domain/radar-editorial-review.entity.js';
import { assessTechAndAiRelevance } from '../domain/radar-triage.entity.js';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function extractSafeImageUrl(rawMetadataJson: unknown): string | null {
  const meta = asRecord(rawMetadataJson);
  const raw = typeof meta.imageUrl === 'string' ? meta.imageUrl.trim() : '';
  if (!raw || !raw.startsWith('https://')) {
    return null;
  }
  return raw;
}

function extractStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function buildInitialDraftFromItem(item: {
  id: string;
  title: string;
  canonicalUrl: string;
  firstCollectedAt: Date;
  rawMetadataJson?: unknown;
  source: { name: string };
  triage: {
    classifiedTopic: string;
    aiStatus: string;
    aiModelVersion: string | null;
    aiPromptVersion: string | null;
    aiDraftJson: unknown;
  } | null;
}): {
  title: string;
  slug: string;
  summary: string | null;
  topicSlug: string | null;
  bodyMarkdown: string;
  evidences: RadarPitchEvidence[];
  aiUsed: boolean;
  aiModelVersion: string | null;
  aiPromptVersion: string | null;
} {
  const aiDraft = asRecord(item.triage?.aiDraftJson);
  const rawMeta = asRecord(item.rawMetadataJson);
  const aiUsed = item.triage?.aiStatus === 'GENERATED';
  const title =
    typeof aiDraft.title === 'string' && aiDraft.title.trim().length >= 5
      ? aiDraft.title.trim()
      : item.title;
  const metaSummary =
    typeof rawMeta.summary === 'string' && rawMeta.summary.trim().length > 0
      ? rawMeta.summary.trim().slice(0, 600)
      : null;
  const summary =
    typeof aiDraft.summary === 'string' && aiDraft.summary.trim().length > 0
      ? aiDraft.summary.trim()
      : metaSummary;
  const context = typeof aiDraft.context === 'string' ? aiDraft.context.trim() : '';
  const limitations = typeof aiDraft.limitations === 'string' ? aiDraft.limitations.trim() : '';

  const bodyParts = [context, limitations ? `Limitações: ${limitations}` : ''].filter(
    (part) => part.length > 0,
  );
  const bodyMarkdown = bodyParts.join('\n\n');

  const evidences: RadarPitchEvidence[] = [
    {
      label: item.source.name,
      url: item.canonicalUrl,
      accessedAt: item.firstCollectedAt.toISOString(),
    },
  ];

  return {
    title,
    slug: slugifyPitchTitle(title, item.id),
    summary,
    topicSlug: item.triage?.classifiedTopic ?? null,
    bodyMarkdown,
    evidences,
    aiUsed,
    aiModelVersion: item.triage?.aiModelVersion ?? null,
    aiPromptVersion: item.triage?.aiPromptVersion ?? null,
  };
}

function mapSourceRights(source: {
  id: string;
  slug: string;
  name: string;
  organization: string;
  status: RadarPitchSourceRightsSnapshot['sourceStatus'];
  isDemo: boolean;
  allowCollect: RadarPitchSourceRightsSnapshot['allowCollect'];
  allowStore: RadarPitchSourceRightsSnapshot['allowStore'];
  allowSendToAi: RadarPitchSourceRightsSnapshot['allowSendToAi'];
  allowSummarize: RadarPitchSourceRightsSnapshot['allowSummarize'];
  allowTranslate: RadarPitchSourceRightsSnapshot['allowTranslate'];
  allowExcerptDisplay: RadarPitchSourceRightsSnapshot['allowExcerptDisplay'];
  allowImageUse: RadarPitchSourceRightsSnapshot['allowImageUse'];
  rightsVerificationRef: string | null;
  rightsReviewedAt: Date | null;
}): RadarPitchSourceRightsSnapshot {
  return {
    sourceId: source.id,
    sourceSlug: source.slug,
    sourceName: source.name,
    organization: source.organization,
    sourceStatus: source.status,
    isDemo: source.isDemo,
    allowCollect: source.allowCollect,
    allowStore: source.allowStore,
    allowSendToAi: source.allowSendToAi,
    allowSummarize: source.allowSummarize,
    allowTranslate: source.allowTranslate,
    allowExcerptDisplay: source.allowExcerptDisplay,
    allowImageUse: source.allowImageUse,
    rightsVerificationRef: source.rightsVerificationRef,
    rightsReviewedAt: source.rightsReviewedAt?.toISOString() ?? null,
  };
}

function mapTriageSnapshot(
  triage: {
    id: string;
    clusterId: string;
    rulesVersion: string;
    decision: string;
    metadataSufficiency: RadarPitchTriageSnapshot['metadataSufficiency'];
    missingDataFlags: string[];
    totalScore: number;
    relevanceScore: number;
    impactScore: number;
    recencyScore: number;
    reportingQualityScore: number;
    audienceInterestScore: number;
    scoreBreakdownJson: unknown;
    scoreRationale: string;
    aiStatus: string;
    aiModelVersion: string | null;
    aiPromptVersion: string | null;
    aiDraftJson: unknown;
    aiLimitationReason: string | null;
    cluster: {
      id: string;
      clusterKey: string;
      canonicalTitle: string;
      itemCount: number;
      distinctSourceCount: number;
    };
  } | null,
): RadarPitchTriageSnapshot {
  if (!triage) {
    return {
      triageId: null,
      clusterId: null,
      clusterKey: null,
      clusterTitle: null,
      clusterItemCount: 0,
      clusterDistinctSourceCount: 0,
      rulesVersion: null,
      decision: null,
      metadataSufficiency: null,
      missingDataFlags: [],
      totalScore: null,
      relevanceScore: null,
      impactScore: null,
      recencyScore: null,
      reportingQualityScore: null,
      audienceInterestScore: null,
      scoreBreakdownJson: {},
      scoreRationale: null,
      aiStatus: null,
      aiModelVersion: null,
      aiPromptVersion: null,
      aiDraftJson: null,
      aiLimitationReason: null,
    };
  }

  return {
    triageId: triage.id,
    clusterId: triage.cluster.id,
    clusterKey: triage.cluster.clusterKey,
    clusterTitle: triage.cluster.canonicalTitle,
    clusterItemCount: triage.cluster.itemCount,
    clusterDistinctSourceCount: triage.cluster.distinctSourceCount,
    rulesVersion: triage.rulesVersion,
    decision: triage.decision,
    metadataSufficiency: triage.metadataSufficiency,
    missingDataFlags: extractStringArray(triage.missingDataFlags),
    totalScore: triage.totalScore,
    relevanceScore: triage.relevanceScore,
    impactScore: triage.impactScore,
    recencyScore: triage.recencyScore,
    reportingQualityScore: triage.reportingQualityScore,
    audienceInterestScore: triage.audienceInterestScore,
    scoreBreakdownJson: asRecord(triage.scoreBreakdownJson),
    scoreRationale: triage.scoreRationale,
    aiStatus: triage.aiStatus,
    aiModelVersion: triage.aiModelVersion,
    aiPromptVersion: triage.aiPromptVersion,
    aiDraftJson: triage.aiDraftJson ? asRecord(triage.aiDraftJson) : null,
    aiLimitationReason: triage.aiLimitationReason,
  };
}

const PITCH_INCLUDE = {
  collectedItem: {
    include: {
      source: true,
      triage: {
        include: {
          cluster: true,
        },
      },
    },
  },
  content: {
    select: {
      id: true,
      slug: true,
      status: true,
      currentVersion: true,
    },
  },
} as const;

type PitchWithRelations = Prisma.RadarEditorialPitchGetPayload<{
  include: typeof PITCH_INCLUDE;
}>;

function mapPitchRecord(row: PitchWithRelations): RadarEditorialPitch {
  const evidences = normalizePitchEvidences(row.evidencesJson).evidences;
  return {
    id: row.id,
    collectedItemId: row.collectedItemId,
    sourceId: row.sourceId,
    contentId: row.contentId,
    contentSlug: row.content?.slug ?? null,
    contentStatus: row.content?.status ?? null,
    contentVersion: row.content?.currentVersion ?? null,
    status: row.status as RadarEditorialPitchStatus,
    version: row.version,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    topicSlug: row.topicSlug,
    bodyMarkdown: row.bodyMarkdown,
    evidences,
    editorialNotes: row.editorialNotes,
    decisionReason: row.decisionReason,
    aiUsed: row.aiUsed,
    aiModelVersion: row.aiModelVersion,
    aiPromptVersion: row.aiPromptVersion,
    humanReviewed: row.humanReviewed,
    reviewedByUserId: row.reviewedByUserId,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    withdrawnAt: row.withdrawnAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    collectedItem: {
      id: row.collectedItem.id,
      title: row.collectedItem.title,
      canonicalUrl: row.collectedItem.canonicalUrl,
      externalId: row.collectedItem.externalId,
      publishedAtSource: row.collectedItem.publishedAtSource?.toISOString() ?? null,
      status: row.collectedItem.status,
      firstCollectedAt: row.collectedItem.firstCollectedAt.toISOString(),
      lastSeenAt: row.collectedItem.lastSeenAt.toISOString(),
      imageUrl: extractSafeImageUrl(row.collectedItem.rawMetadataJson),
    },
    sourceRights: mapSourceRights(row.collectedItem.source),
    triage: mapTriageSnapshot(row.collectedItem.triage),
  };
}

@Injectable()
export class PrismaRadarEditorialReviewRepository implements RadarEditorialReviewRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listPitches(filter: ListRadarPitchesFilter): Promise<RadarEditorialPitch[]> {
    const includeDiscardedStatuses =
      filter.status === 'REJECTED' || filter.status === 'WITHDRAWN';
    const items = await this.prisma.radarCollectedItem.findMany({
      where: {
        ...(filter.sourceId ? { sourceId: filter.sourceId } : {}),
        ...(includeDiscardedStatuses
          ? {}
          : {
              OR: [
                {
                  editorialPitch: {
                    is: {
                      status: { notIn: ['REJECTED', 'WITHDRAWN'] },
                    },
                  },
                },
                {
                  editorialPitch: { is: null },
                  status: { not: 'DISCARDED' },
                  OR: [
                    { triage: { is: null } },
                    { triage: { decision: { notIn: ['DISCARDED', 'DUPLICATE'] } } },
                  ],
                },
              ],
            }),
        ...(filter.q
          ? {
              OR: [
                { title: { contains: filter.q, mode: 'insensitive' } },
                {
                  editorialPitch: {
                    title: { contains: filter.q, mode: 'insensitive' },
                  },
                },
                {
                  source: {
                    name: { contains: filter.q, mode: 'insensitive' },
                  },
                },
              ],
            }
          : {}),
        ...(filter.status
          ? filter.status === 'PENDING_REVIEW'
            ? {
                OR: [
                  { editorialPitch: { is: null } },
                  { editorialPitch: { status: 'PENDING_REVIEW' } },
                ],
              }
            : { editorialPitch: { status: filter.status } }
          : {}),
      },
      include: {
        source: true,
        triage: {
          include: {
            cluster: true,
          },
        },
        editorialPitch: {
          include: {
            content: {
              select: {
                id: true,
                slug: true,
                status: true,
                currentVersion: true,
              },
            },
          },
        },
      },
      orderBy: [{ lastSeenAt: 'desc' }],
      take: Math.min((filter.limit ?? 50) * 2, 200),
    });

    const relevantItems = items.filter((item) => {
      if (item.editorialPitch) {
        return true;
      }
      if (item.triage) {
        return item.triage.decision !== 'DISCARDED' && item.triage.decision !== 'DUPLICATE';
      }
      const meta = asRecord(item.rawMetadataJson);
      const summary =
        typeof meta.summary === 'string'
          ? meta.summary
          : typeof meta.description === 'string'
            ? meta.description
            : '';
      return assessTechAndAiRelevance(item.title, summary).isTechOrAiRelevant;
    });

    const mapped = relevantItems.slice(0, filter.limit ?? 50).map((item): RadarEditorialPitch => {
      if (item.editorialPitch) {
        return mapPitchRecord({
          ...item.editorialPitch,
          collectedItem: item,
        });
      }

      const initial = buildInitialDraftFromItem(item);
      return {
        id: item.id,
        collectedItemId: item.id,
        sourceId: item.sourceId,
        contentId: null,
        contentSlug: null,
        contentStatus: null,
        contentVersion: null,
        status: 'PENDING_REVIEW',
        version: 1,
        title: initial.title,
        slug: initial.slug,
        summary: initial.summary,
        topicSlug: initial.topicSlug,
        bodyMarkdown: initial.bodyMarkdown,
        evidences: initial.evidences,
        editorialNotes: null,
        decisionReason: null,
        aiUsed: initial.aiUsed,
        aiModelVersion: initial.aiModelVersion,
        aiPromptVersion: initial.aiPromptVersion,
        humanReviewed: false,
        reviewedByUserId: null,
        reviewedAt: null,
        publishedAt: null,
        withdrawnAt: null,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
        collectedItem: {
          id: item.id,
          title: item.title,
          canonicalUrl: item.canonicalUrl,
          externalId: item.externalId,
          publishedAtSource: item.publishedAtSource?.toISOString() ?? null,
          status: item.status,
          firstCollectedAt: item.firstCollectedAt.toISOString(),
          lastSeenAt: item.lastSeenAt.toISOString(),
          imageUrl: extractSafeImageUrl(item.rawMetadataJson),
        },
        sourceRights: mapSourceRights(item.source),
        triage: mapTriageSnapshot(item.triage),
      };
    });

    if (filter.aiUsed !== undefined) {
      return mapped.filter((entry) => entry.aiUsed === filter.aiUsed);
    }

    return mapped;
  }

  async findPitchByIdOrItemId(id: string): Promise<RadarEditorialPitch | null> {
    const row = await this.prisma.radarEditorialPitch.findFirst({
      where: {
        OR: [{ id }, { collectedItemId: id }],
      },
      include: PITCH_INCLUDE,
    });
    return row ? mapPitchRecord(row) : null;
  }

  async ensurePitchForCollectedItem(
    collectedItemId: string,
    actorUserId: string,
    requestId: string | null,
  ): Promise<RadarEditorialPitch | null> {
    const item = await this.prisma.radarCollectedItem.findUnique({
      where: { id: collectedItemId },
      include: {
        source: true,
        triage: {
          include: {
            cluster: true,
          },
        },
      },
    });
    if (!item) {
      return null;
    }

    const initial = buildInitialDraftFromItem(item);
    const created = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.radarEditorialPitch.findUnique({
        where: { collectedItemId: item.id },
        include: PITCH_INCLUDE,
      });
      if (existing) {
        return existing;
      }

      const pitchId = `rpitch_${crypto.randomUUID()}`;
      const pitch = await tx.radarEditorialPitch.create({
        data: {
          id: pitchId,
          collectedItemId: item.id,
          sourceId: item.sourceId,
          status: 'PENDING_REVIEW',
          version: 1,
          title: initial.title,
          slug: initial.slug,
          summary: initial.summary,
          topicSlug: initial.topicSlug,
          bodyMarkdown: initial.bodyMarkdown,
          evidencesJson: initial.evidences as unknown as Prisma.InputJsonValue,
          aiUsed: initial.aiUsed,
          aiModelVersion: initial.aiModelVersion,
          aiPromptVersion: initial.aiPromptVersion,
          humanReviewed: false,
        },
        include: PITCH_INCLUDE,
      });

      await tx.radarPitchAuditEvent.create({
        data: {
          id: `rpa_${crypto.randomUUID()}`,
          pitchId: pitch.id,
          actorUserId,
          action: 'OPENED',
          fromStatus: null,
          toStatus: 'PENDING_REVIEW',
          reason: 'Pauta aberta para revisão editorial.',
          requestId,
          snapshotJson: {
            collectedItemId: item.id,
            aiUsed: initial.aiUsed,
          } as Prisma.InputJsonValue,
        },
      });

      return pitch;
    });

    return mapPitchRecord(created);
  }

  async listAuditEvents(pitchId: string): Promise<RadarPitchAuditEvent[]> {
    const rows = await this.prisma.radarPitchAuditEvent.findMany({
      where: { pitchId },
      include: {
        actor: {
          select: {
            name: true,
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
    });

    return rows.map((row) => ({
      id: row.id,
      pitchId: row.pitchId,
      actorUserId: row.actorUserId,
      actorName: row.actor?.name ?? null,
      action: row.action as RadarPitchAuditAction,
      fromStatus: (row.fromStatus as RadarEditorialPitchStatus | null) ?? null,
      toStatus: row.toStatus as RadarEditorialPitchStatus,
      reason: row.reason,
      requestId: row.requestId,
      snapshotJson: asRecord(row.snapshotJson),
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async savePitchDraft(input: UpsertPitchDraftRecordInput): Promise<RadarEditorialPitch> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const current = await tx.radarEditorialPitch.findUnique({
        where: { id: input.pitchId },
      });
      if (!current) {
        throw new ApiDomainError({
          code: 'NOT_FOUND',
          message: 'Pauta editorial não encontrada.',
          statusCode: 404,
        });
      }

      const now = new Date();
      const result = await tx.radarEditorialPitch.updateMany({
        where: {
          id: input.pitchId,
          version: input.expectedVersion,
        },
        data: {
          version: { increment: 1 },
          title: input.title,
          slug: input.slug,
          summary: input.summary,
          topicSlug: input.topicSlug,
          bodyMarkdown: input.bodyMarkdown,
          evidencesJson: input.evidences as unknown as Prisma.InputJsonValue,
          editorialNotes: input.editorialNotes,
          contentId: input.contentId,
          status: input.nextStatus,
          humanReviewed: input.humanReviewed,
          reviewedByUserId: input.reviewedByUserId,
          reviewedAt: input.reviewedAt ? new Date(input.reviewedAt) : current.reviewedAt,
          publishedAt:
            input.nextStatus === 'PUBLISHED' ? (current.publishedAt ?? now) : current.publishedAt,
          decisionReason: input.reason ?? current.decisionReason,
        },
      });

      if (result.count === 0) {
        throw new ApiDomainError({
          code: 'CONFLICT',
          message: 'Conflito de concorrência ao atualizar pauta. Recarregue e tente novamente.',
          statusCode: 409,
        });
      }

      await tx.radarPitchAuditEvent.create({
        data: {
          id: `rpa_${crypto.randomUUID()}`,
          pitchId: input.pitchId,
          actorUserId: input.actorUserId,
          action: input.auditAction,
          fromStatus: current.status,
          toStatus: input.nextStatus,
          reason: input.reason,
          requestId: input.requestId,
          snapshotJson: input.snapshotJson as Prisma.InputJsonValue,
        },
      });

      if (input.nextStatus === 'PUBLISHED') {
        await tx.radarCollectedItem.update({
          where: { id: current.collectedItemId },
          data: { isPublished: true },
        });
      }

      return tx.radarEditorialPitch.findUniqueOrThrow({
        where: { id: input.pitchId },
        include: PITCH_INCLUDE,
      });
    });

    return mapPitchRecord(updated);
  }

  async resolveAutoPublishActor(): Promise<{ userId: string; displayName: string } | null> {
    const adminOrEditor = await this.prisma.user.findFirst({
      where: {
        OR: [
          { role: { in: ['ADMIN', 'EDITOR'] } },
          { roles: { some: { role: { in: ['ADMIN', 'EDITOR'] } } } },
        ],
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true },
    });
    if (adminOrEditor) {
      return { userId: adminOrEditor.id, displayName: adminOrEditor.name || 'Radar Orbyze' };
    }
    const fallbackUser = await this.prisma.user.findFirst({
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true },
    });
    return fallbackUser
      ? { userId: fallbackUser.id, displayName: fallbackUser.name || 'Radar Orbyze' }
      : null;
  }

  async listAutoPublishCandidateItemIds(input: {
    readonly sourceId?: string;
    readonly limit: number;
  }): Promise<string[]> {
    const rows = await this.prisma.radarCollectedItem.findMany({
      where: {
        ...(input.sourceId ? { sourceId: input.sourceId } : {}),
        isPublished: false,
        status: { not: 'DISCARDED' },
        source: {
          status: 'APPROVED',
          isDemo: false,
          allowCollect: 'ALLOWED',
          allowStore: 'ALLOWED',
        },
        triage: {
          decision: 'READY_FOR_REVIEW',
        },
        OR: [{ editorialPitch: { is: null } }, { editorialPitch: { status: 'PENDING_REVIEW' } }],
      },
      orderBy: [{ triage: { totalScore: 'desc' } }, { lastSeenAt: 'desc' }],
      take: Math.min(Math.max(input.limit, 1), 100),
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  async transitionPitch(input: TransitionPitchRecordInput): Promise<RadarEditorialPitch> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.radarEditorialPitch.updateMany({
        where: {
          id: input.pitchId,
          version: input.expectedVersion,
          status: input.fromStatus,
        },
        data: {
          version: { increment: 1 },
          status: input.toStatus,
          ...(input.contentId !== undefined ? { contentId: input.contentId } : {}),
          ...(input.humanReviewed !== undefined ? { humanReviewed: input.humanReviewed } : {}),
          ...(input.reviewedByUserId !== undefined
            ? { reviewedByUserId: input.reviewedByUserId }
            : {}),
          ...(input.reviewedAt !== undefined
            ? { reviewedAt: input.reviewedAt ? new Date(input.reviewedAt) : null }
            : {}),
          ...(input.publishedAt !== undefined
            ? { publishedAt: input.publishedAt ? new Date(input.publishedAt) : null }
            : {}),
          ...(input.withdrawnAt !== undefined
            ? { withdrawnAt: input.withdrawnAt ? new Date(input.withdrawnAt) : null }
            : {}),
          decisionReason: input.decisionReason,
        },
      });

      if (result.count === 0) {
        throw new ApiDomainError({
          code: 'CONFLICT',
          message: 'Conflito de versão ou status na transição da pauta.',
          statusCode: 409,
        });
      }

      await tx.radarPitchAuditEvent.create({
        data: {
          id: `rpa_${crypto.randomUUID()}`,
          pitchId: input.pitchId,
          actorUserId: input.actorUserId,
          action: input.auditAction,
          fromStatus: input.fromStatus,
          toStatus: input.toStatus,
          reason: input.decisionReason,
          requestId: input.requestId,
          snapshotJson: input.snapshotJson as Prisma.InputJsonValue,
        },
      });

      return tx.radarEditorialPitch.findUniqueOrThrow({
        where: { id: input.pitchId },
        include: PITCH_INCLUDE,
      });
    });

    return mapPitchRecord(updated);
  }
}
