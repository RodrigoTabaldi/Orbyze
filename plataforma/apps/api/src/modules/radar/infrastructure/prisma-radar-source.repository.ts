import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  Prisma,
  RadarSource as PrismaRadarSource,
  RadarSourceAuditEvent as PrismaRadarSourceAuditEvent,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  CreateRadarSourceRecordInput,
  ListRadarSourcesFilter,
  RadarSourceRepository,
  TransitionRadarSourceStatusInput,
  UpdateRadarSourceRecordInput,
} from '../application/radar-source.port.js';
import type { RadarSource, RadarSourceAuditEvent } from '../domain/radar-source.entity.js';

function mapRadarSourceRow(row: PrismaRadarSource): RadarSource {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    organization: row.organization,
    category: row.category,
    language: row.language,
    topics: [...row.topics],
    approvedDomains: [...row.approvedDomains],
    approvedEndpoints: [...row.approvedEndpoints],
    sourceType: row.sourceType,
    independence: row.independence,
    fetchFormat: row.fetchFormat,
    fetchIntervalMinutes: row.fetchIntervalMinutes,
    maxItemsPerRun: row.maxItemsPerRun,
    maxRequestsPerHour: row.maxRequestsPerHour,
    status: row.status,
    isDemo: row.isDemo,
    ownerUserId: row.ownerUserId,
    rightsReviewedAt: row.rightsReviewedAt ? row.rightsReviewedAt.toISOString() : null,
    rightsReviewedById: row.rightsReviewedById,
    rightsVerificationRef: row.rightsVerificationRef,
    rightsNotes: row.rightsNotes,
    rights: {
      allowCollect: row.allowCollect,
      allowStore: row.allowStore,
      allowSendToAi: row.allowSendToAi,
      allowSummarize: row.allowSummarize,
      allowTranslate: row.allowTranslate,
      allowExcerptDisplay: row.allowExcerptDisplay,
      allowImageUse: row.allowImageUse,
    },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapAuditRow(row: PrismaRadarSourceAuditEvent): RadarSourceAuditEvent {
  return {
    id: row.id,
    sourceId: row.sourceId,
    actorUserId: row.actorUserId,
    action: row.action,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    reason: row.reason,
    requestId: row.requestId,
    snapshotJson:
      row.snapshotJson && typeof row.snapshotJson === 'object' && !Array.isArray(row.snapshotJson)
        ? (row.snapshotJson as Record<string, unknown>)
        : {},
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class PrismaRadarSourceRepository implements RadarSourceRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async countNonArchivedSources(): Promise<number> {
    return this.prisma.radarSource.count({
      where: { status: { not: 'ARCHIVED' } },
    });
  }

  async listSources(filter: ListRadarSourcesFilter): Promise<RadarSource[]> {
    const where: Prisma.RadarSourceWhereInput = {};
    if (filter.status) {
      where.status = filter.status;
    }
    if (filter.category) {
      where.category = filter.category;
    }
    if (filter.independence) {
      where.independence = filter.independence;
    }
    if (!filter.includeDemo) {
      where.isDemo = false;
    }
    if (filter.q && filter.q.trim().length > 0) {
      const q = filter.q.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { organization: { contains: q, mode: 'insensitive' } },
        { slug: { contains: q, mode: 'insensitive' } },
      ];
    }

    const rows = await this.prisma.radarSource.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      take: 100,
    });

    return rows.map(mapRadarSourceRow);
  }

  async listCollectibleSources(): Promise<RadarSource[]> {
    const rows = await this.prisma.radarSource.findMany({
      where: {
        status: 'APPROVED',
        isDemo: false,
        allowCollect: 'ALLOWED',
        allowStore: 'ALLOWED',
      },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: 100,
    });

    return rows.map(mapRadarSourceRow);
  }

  async findById(id: string): Promise<RadarSource | null> {
    const row = await this.prisma.radarSource.findUnique({ where: { id } });
    return row ? mapRadarSourceRow(row) : null;
  }

  async findBySlug(slug: string): Promise<RadarSource | null> {
    const row = await this.prisma.radarSource.findUnique({ where: { slug } });
    return row ? mapRadarSourceRow(row) : null;
  }

  async listAuditEvents(sourceId: string): Promise<RadarSourceAuditEvent[]> {
    const rows = await this.prisma.radarSourceAuditEvent.findMany({
      where: { sourceId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    return rows.map(mapAuditRow);
  }

  async createSource(input: CreateRadarSourceRecordInput): Promise<RadarSource> {
    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.radarSource.create({
        data: {
          id: input.id,
          slug: input.slug,
          name: input.name,
          organization: input.organization,
          category: input.category,
          language: input.language,
          topics: [...input.topics],
          approvedDomains: [...input.approvedDomains],
          approvedEndpoints: [...input.approvedEndpoints],
          sourceType: input.sourceType,
          independence: input.independence,
          fetchFormat: input.fetchFormat,
          fetchIntervalMinutes: input.fetchIntervalMinutes,
          maxItemsPerRun: input.maxItemsPerRun,
          maxRequestsPerHour: input.maxRequestsPerHour,
          status: 'DRAFT',
          isDemo: input.isDemo,
          ownerUserId: input.ownerUserId,
          rightsVerificationRef: input.rightsVerificationRef,
          rightsNotes: input.rightsNotes,
          allowCollect: input.rights.allowCollect,
          allowStore: input.rights.allowStore,
          allowSendToAi: input.rights.allowSendToAi,
          allowSummarize: input.rights.allowSummarize,
          allowTranslate: input.rights.allowTranslate,
          allowExcerptDisplay: input.rights.allowExcerptDisplay,
          allowImageUse: input.rights.allowImageUse,
        },
      });

      await tx.radarSourceAuditEvent.create({
        data: {
          id: `raud_${crypto.randomUUID().replace(/-/g, '')}`,
          sourceId: row.id,
          actorUserId: input.actorUserId,
          action: 'CREATED',
          fromStatus: null,
          toStatus: 'DRAFT',
          reason: null,
          requestId: input.requestId,
          snapshotJson: {
            slug: row.slug,
            isDemo: row.isDemo,
            approvedDomains: row.approvedDomains,
            approvedEndpoints: row.approvedEndpoints,
            rights: input.rights,
          } as unknown as Prisma.InputJsonValue,
        },
      });

      return row;
    });

    return mapRadarSourceRow(created);
  }

  async updateSource(input: UpdateRadarSourceRecordInput): Promise<RadarSource> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.radarSource.findUniqueOrThrow({ where: { id: input.id } });
      const row = await tx.radarSource.update({
        where: { id: input.id },
        data: {
          name: input.name,
          organization: input.organization,
          category: input.category,
          language: input.language,
          topics: [...input.topics],
          approvedDomains: [...input.approvedDomains],
          approvedEndpoints: [...input.approvedEndpoints],
          sourceType: input.sourceType,
          independence: input.independence,
          fetchFormat: input.fetchFormat,
          fetchIntervalMinutes: input.fetchIntervalMinutes,
          maxItemsPerRun: input.maxItemsPerRun,
          maxRequestsPerHour: input.maxRequestsPerHour,
          ownerUserId: input.ownerUserId,
          rightsReviewedAt: input.rightsReviewedAt ? new Date(input.rightsReviewedAt) : null,
          rightsReviewedById: input.rightsReviewedById,
          rightsVerificationRef: input.rightsVerificationRef,
          rightsNotes: input.rightsNotes,
          allowCollect: input.rights.allowCollect,
          allowStore: input.rights.allowStore,
          allowSendToAi: input.rights.allowSendToAi,
          allowSummarize: input.rights.allowSummarize,
          allowTranslate: input.rights.allowTranslate,
          allowExcerptDisplay: input.rights.allowExcerptDisplay,
          allowImageUse: input.rights.allowImageUse,
        },
      });

      await tx.radarSourceAuditEvent.create({
        data: {
          id: `raud_${crypto.randomUUID().replace(/-/g, '')}`,
          sourceId: row.id,
          actorUserId: input.actorUserId,
          action: input.auditAction,
          fromStatus: existing.status,
          toStatus: row.status,
          reason: input.reason,
          requestId: input.requestId,
          snapshotJson: input.snapshotJson as unknown as Prisma.InputJsonValue,
        },
      });

      return row;
    });

    return mapRadarSourceRow(updated);
  }

  async transitionStatus(input: TransitionRadarSourceStatusInput): Promise<RadarSource> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.radarSource.update({
        where: { id: input.id },
        data: {
          status: input.toStatus,
          ...(input.rightsReviewedAt !== undefined
            ? {
                rightsReviewedAt: input.rightsReviewedAt ? new Date(input.rightsReviewedAt) : null,
              }
            : {}),
          ...(input.rightsReviewedById !== undefined
            ? { rightsReviewedById: input.rightsReviewedById }
            : {}),
        },
      });

      await tx.radarSourceAuditEvent.create({
        data: {
          id: `raud_${crypto.randomUUID().replace(/-/g, '')}`,
          sourceId: row.id,
          actorUserId: input.actorUserId,
          action: input.auditAction,
          fromStatus: input.fromStatus,
          toStatus: input.toStatus,
          reason: input.reason,
          requestId: input.requestId,
          snapshotJson: input.snapshotJson as unknown as Prisma.InputJsonValue,
        },
      });

      return row;
    });

    return mapRadarSourceRow(updated);
  }
}
