import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  ContentKind,
  ContentStatus,
  NewsOverrideAction,
  NewsSelectionAuditAction,
  NewsSelectionSnapshotStatus,
  type Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  ComputedNewsSelection,
  NewsEditorialOverrideInput,
  NewsOverrideActionType,
  NewsSelectionCandidate,
} from '../domain/news-selection.js';
import type {
  ActiveNewsSelectionView,
  NewsSelectionOverrideRecord,
  NewsSelectionRepository,
  NewsSelectionStatusView,
  PublicNewsSelectionItem,
} from '../application/news-selection.port.js';

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function extractHostLabel(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

@Injectable()
export class PrismaNewsSelectionRepository implements NewsSelectionRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async loadPublishedNewsCandidates(): Promise<NewsSelectionCandidate[]> {
    const rows = await this.prisma.content.findMany({
      where: {
        kind: ContentKind.ARTICLE,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
        publishedAt: { not: null },
      },
      select: {
        id: true,
        slug: true,
        kind: true,
        status: true,
        publishedAt: true,
        topic: { select: { slug: true } },
        publishedRevision: {
          select: {
            title: true,
            summary: true,
            data: true,
            reviewedAt: true,
            articleDetail: {
              select: {
                sourcesJson: true,
                sourceDate: true,
                reviewedAt: true,
                readingMinutes: true,
                isFictional: true,
              },
            },
          },
        },
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
    });

    const candidates: NewsSelectionCandidate[] = [];
    for (const row of rows) {
      const rev = row.publishedRevision;
      if (!rev || !row.publishedAt) continue;

      const data = asObject(rev.data);
      const articleType = asString(data.articleType) ?? 'news';
      const detail = rev.articleDetail;
      const rawSources = Array.isArray(detail?.sourcesJson) ? detail.sourcesJson : [];
      const firstSource = rawSources.length > 0 ? asObject(rawSources[0]) : {};
      const sourceUrl = asString(firstSource.url);
      const sourceLabel =
        asString(firstSource.label) ??
        asString(data.sourceLabel) ??
        extractHostLabel(sourceUrl) ??
        'Orbyze Radar';
      const organization =
        asString(data.organization) ?? extractHostLabel(sourceUrl) ?? sourceLabel;
      const eventKey = asString(data.eventKey) ?? row.slug;
      const eventDateRaw = asString(data.eventDate);
      const eventDate =
        detail?.sourceDate ??
        (eventDateRaw && !Number.isNaN(Date.parse(eventDateRaw)) ? new Date(eventDateRaw) : null);

      const imageObj = asObject(data.image);
      const imageUrl = asString(data.imageUrl) ?? asString(imageObj.url);
      const imageAlt = asString(data.imageAlt) ?? asString(imageObj.alt);
      const imageAuthorized =
        asBoolean(data.imageAuthorized, false) || asBoolean(imageObj.authorized, false);

      const signalsObj = asObject(data.selectionSignals);

      candidates.push({
        contentId: row.id,
        slug: row.slug,
        kind: row.kind,
        status: row.status,
        articleType,
        title: rev.title,
        summary: rev.summary,
        topic: row.topic?.slug ?? asString(data.topicKey),
        publishedAt: row.publishedAt,
        eventDate,
        reviewedAt: detail?.reviewedAt ?? rev.reviewedAt,
        readingMinutes: detail?.readingMinutes ?? null,
        featured: asBoolean(data.featured, false),
        sourceLabel,
        sourceUrl,
        organization,
        eventKey,
        imageUrl,
        imageAlt,
        imageAuthorized,
        sourcesCount: rawSources.length,
        humanReviewed: detail?.reviewedAt !== null || rev.reviewedAt !== null,
        aiAssisted: asBoolean(data.aiAssisted, false),
        isFictional: detail?.isFictional ?? asBoolean(data.fictionalDemo, false),
        signals: {
          relevance: asNumber(signalsObj.relevance),
          impact: asNumber(signalsObj.impact),
          audienceInterest: asNumber(signalsObj.audienceInterest),
        },
      });
    }

    return candidates;
  }

  async loadActiveOverrides(now: Date = new Date()): Promise<NewsEditorialOverrideInput[]> {
    const rows = await this.prisma.newsEditorialOverride.findMany({
      where: {
        active: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    });

    return rows.map((row) => ({
      contentId: row.contentId,
      action: row.action,
      position: row.position,
      reason: row.reason,
      actorUserId: row.actorUserId,
      expiresAt: row.expiresAt,
    }));
  }

  async publishSelectionSnapshotAtomically(input: {
    readonly computed: ComputedNewsSelection;
    readonly refreshIntervalMinutes: number;
    readonly generatedAt: Date;
    readonly actorUserId?: string | null;
    readonly reason?: string | null;
  }): Promise<ActiveNewsSelectionView> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(1330790997, 1)`;

      const latest = await tx.newsSelectionSnapshot.findFirst({
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const version = (latest?.version ?? 0) + 1;
      const snapshotId = `sel_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
      const activatedAt = new Date();

      await tx.newsSelectionSnapshot.updateMany({
        where: { status: NewsSelectionSnapshotStatus.ACTIVE },
        data: { status: NewsSelectionSnapshotStatus.SUPERSEDED },
      });

      await tx.newsSelectionSnapshot.create({
        data: {
          id: snapshotId,
          version,
          status: NewsSelectionSnapshotStatus.ACTIVE,
          ruleVersion: input.computed.ruleVersion,
          refreshIntervalMinutes: input.refreshIntervalMinutes,
          eligibleCount: input.computed.eligibleCount,
          selectedCount: input.computed.selectedCount,
          homeCount: input.computed.homeCount,
          generatedAt: input.generatedAt,
          activatedAt,
        },
      });

      if (input.computed.items.length > 0) {
        await tx.newsSelectionItem.createMany({
          data: input.computed.items.map((item) => ({
            id: `seli_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`,
            snapshotId,
            contentId: item.contentId,
            selectionRank: item.selectionRank,
            homeRank: item.homeRank,
            pinned: item.pinned,
            overrideAction: item.overrideAction
              ? (item.overrideAction as NewsOverrideAction)
              : null,
            scoreTotal: item.scoreTotal,
            scoreBreakdownJson: item.scoreBreakdown as unknown as Prisma.InputJsonValue,
            sourceLabel: item.sourceLabel,
            sourceUrl: item.sourceUrl,
            organization: item.organization,
            topic: item.topic,
            eventKey: item.eventKey,
            imageUrl: item.imageUrl,
            imageAlt: item.imageAlt,
            imageAuthorized: item.imageAuthorized,
            publishedAt: item.publishedAt,
            eventDate: item.eventDate,
            reviewedAt: item.reviewedAt,
          })),
        });
      }

      await tx.newsSelectionAuditEvent.create({
        data: {
          id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`,
          snapshotId,
          actorUserId: input.actorUserId ?? null,
          action: NewsSelectionAuditAction.SNAPSHOT_PUBLISHED,
          reason: input.reason ?? 'scheduled_refresh',
          metadataJson: {
            version,
            eligibleCount: input.computed.eligibleCount,
            selectedCount: input.computed.selectedCount,
            homeCount: input.computed.homeCount,
          },
        },
      });

      const items: PublicNewsSelectionItem[] = input.computed.items.map((item) => ({
        contentId: item.contentId,
        slug: item.slug,
        title: item.title,
        summary: item.summary,
        topic: item.topic,
        readingMinutes: item.readingMinutes,
        publishedAt: item.publishedAt.toISOString(),
        eventDate: item.eventDate ? item.eventDate.toISOString() : null,
        reviewedAt: item.reviewedAt ? item.reviewedAt.toISOString() : null,
        selectionRank: item.selectionRank,
        homeRank: item.homeRank,
        pinned: item.pinned,
        scoreTotal: item.scoreTotal,
        sourceLabel: item.sourceLabel,
        sourceUrl: item.sourceUrl,
        organization: item.organization,
        imageUrl: item.imageUrl,
        imageAlt: item.imageAlt,
        imageAuthorized: item.imageAuthorized,
        aiAssisted: item.aiAssisted,
        humanReviewed: item.humanReviewed,
      }));

      return {
        snapshotId,
        version,
        ruleVersion: input.computed.ruleVersion,
        refreshIntervalMinutes: input.refreshIntervalMinutes,
        generatedAt: input.generatedAt.toISOString(),
        activatedAt: activatedAt.toISOString(),
        eligibleCount: input.computed.eligibleCount,
        selectedCount: input.computed.selectedCount,
        homeCount: input.computed.homeCount,
        items,
      };
    });
  }

  async recordSelectionFailure(input: {
    readonly ruleVersion: string;
    readonly refreshIntervalMinutes: number;
    readonly errorMessage: string;
    readonly generatedAt: Date;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(1330790997, 1)`;
      const latest = await tx.newsSelectionSnapshot.findFirst({
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const version = (latest?.version ?? 0) + 1;
      const snapshotId = `sel_fail_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

      await tx.newsSelectionSnapshot.create({
        data: {
          id: snapshotId,
          version,
          status: NewsSelectionSnapshotStatus.FAILED,
          ruleVersion: input.ruleVersion,
          refreshIntervalMinutes: input.refreshIntervalMinutes,
          errorMessage: input.errorMessage.slice(0, 500),
          generatedAt: input.generatedAt,
        },
      });

      await tx.newsSelectionAuditEvent.create({
        data: {
          id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`,
          snapshotId,
          action: NewsSelectionAuditAction.SNAPSHOT_FAILED,
          reason: input.errorMessage.slice(0, 500),
          metadataJson: { version, ruleVersion: input.ruleVersion },
        },
      });
    });
  }

  async getActiveSelection(): Promise<ActiveNewsSelectionView | null> {
    const snapshot = await this.prisma.newsSelectionSnapshot.findFirst({
      where: { status: NewsSelectionSnapshotStatus.ACTIVE },
      orderBy: { version: 'desc' },
      include: {
        items: {
          where: {
            content: {
              kind: ContentKind.ARTICLE,
              status: ContentStatus.PUBLISHED,
              publishedRevisionId: { not: null },
            },
          },
          orderBy: { selectionRank: 'asc' },
          include: {
            content: {
              select: {
                slug: true,
                publishedRevision: {
                  select: {
                    title: true,
                    summary: true,
                    data: true,
                    articleDetail: {
                      select: {
                        readingMinutes: true,
                        reviewedAt: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!snapshot) {
      return null;
    }

    const items: PublicNewsSelectionItem[] = [];
    for (const row of snapshot.items) {
      const rev = row.content.publishedRevision;
      if (!rev) continue;
      const data = asObject(rev.data);
      const articleType = asString(data.articleType) ?? 'news';
      if (articleType !== 'news') continue;

      items.push({
        contentId: row.contentId,
        slug: row.content.slug,
        title: rev.title,
        summary: rev.summary,
        topic: row.topic,
        readingMinutes: rev.articleDetail?.readingMinutes ?? null,
        publishedAt: row.publishedAt.toISOString(),
        eventDate: row.eventDate ? row.eventDate.toISOString() : null,
        reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
        selectionRank: row.selectionRank,
        homeRank: row.homeRank,
        pinned: row.pinned,
        scoreTotal: row.scoreTotal,
        sourceLabel: row.sourceLabel,
        sourceUrl: row.sourceUrl,
        organization: row.organization,
        imageUrl: row.imageAuthorized ? row.imageUrl : null,
        imageAlt: row.imageAuthorized ? row.imageAlt : null,
        imageAuthorized: row.imageAuthorized,
        aiAssisted: asBoolean(data.aiAssisted, false),
        humanReviewed: row.reviewedAt !== null || rev.articleDetail?.reviewedAt !== null,
      });
    }

    return {
      snapshotId: snapshot.id,
      version: snapshot.version,
      ruleVersion: snapshot.ruleVersion,
      refreshIntervalMinutes: snapshot.refreshIntervalMinutes,
      generatedAt: snapshot.generatedAt.toISOString(),
      activatedAt: (snapshot.activatedAt ?? snapshot.createdAt).toISOString(),
      eligibleCount: snapshot.eligibleCount,
      selectedCount: items.length,
      homeCount: items.filter((item) => item.homeRank !== null).length,
      items,
    };
  }

  async withdrawContentFromActiveSelection(input: {
    readonly contentId: string;
    readonly actorUserId?: string | null;
    readonly reason?: string | null;
  }): Promise<{ withdrawn: boolean; slug: string | null }> {
    return this.prisma.$transaction(async (tx) => {
      const active = await tx.newsSelectionSnapshot.findFirst({
        where: { status: NewsSelectionSnapshotStatus.ACTIVE },
        orderBy: { version: 'desc' },
        select: { id: true },
      });
      if (!active) {
        return { withdrawn: false, slug: null };
      }

      const existing = await tx.newsSelectionItem.findFirst({
        where: { snapshotId: active.id, contentId: input.contentId },
        include: { content: { select: { slug: true } } },
      });
      if (!existing) {
        return { withdrawn: false, slug: null };
      }

      await tx.newsSelectionItem.delete({ where: { id: existing.id } });

      const remaining = await tx.newsSelectionItem.findMany({
        where: { snapshotId: active.id },
        select: { homeRank: true },
      });

      await tx.newsSelectionSnapshot.update({
        where: { id: active.id },
        data: {
          selectedCount: remaining.length,
          homeCount: remaining.filter((item) => item.homeRank !== null).length,
        },
      });

      await tx.newsSelectionAuditEvent.create({
        data: {
          id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`,
          snapshotId: active.id,
          contentId: input.contentId,
          actorUserId: input.actorUserId ?? null,
          action: NewsSelectionAuditAction.ITEM_WITHDRAWN,
          reason: input.reason ?? 'content_withdrawn',
          metadataJson: { slug: existing.content.slug },
        },
      });

      return { withdrawn: true, slug: existing.content.slug };
    });
  }

  async upsertEditorialOverride(input: {
    readonly contentId: string;
    readonly action: NewsOverrideActionType;
    readonly position: number | null;
    readonly reason: string;
    readonly actorUserId: string;
    readonly expiresAt: Date | null;
  }): Promise<NewsSelectionOverrideRecord> {
    return this.prisma.$transaction(async (tx) => {
      const id = `ovr_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
      const record = await tx.newsEditorialOverride.upsert({
        where: { contentId: input.contentId },
        create: {
          id,
          contentId: input.contentId,
          action: input.action as NewsOverrideAction,
          position: input.position,
          reason: input.reason,
          actorUserId: input.actorUserId,
          active: true,
          expiresAt: input.expiresAt,
        },
        update: {
          action: input.action as NewsOverrideAction,
          position: input.position,
          reason: input.reason,
          actorUserId: input.actorUserId,
          active: true,
          expiresAt: input.expiresAt,
        },
      });

      await tx.newsSelectionAuditEvent.create({
        data: {
          id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`,
          contentId: input.contentId,
          actorUserId: input.actorUserId,
          action: NewsSelectionAuditAction.OVERRIDE_SET,
          reason: input.reason,
          metadataJson: { action: input.action, position: input.position },
        },
      });

      return {
        id: record.id,
        contentId: record.contentId,
        action: record.action,
        position: record.position,
        reason: record.reason,
        actorUserId: record.actorUserId,
        active: record.active,
        expiresAt: record.expiresAt ? record.expiresAt.toISOString() : null,
        updatedAt: record.updatedAt.toISOString(),
      };
    });
  }

  async clearEditorialOverride(input: {
    readonly contentId: string;
    readonly actorUserId: string;
    readonly reason: string;
  }): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.newsEditorialOverride.findUnique({
        where: { contentId: input.contentId },
      });
      if (!existing || !existing.active) {
        return false;
      }

      await tx.newsEditorialOverride.update({
        where: { contentId: input.contentId },
        data: { active: false },
      });

      await tx.newsSelectionAuditEvent.create({
        data: {
          id: `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`,
          contentId: input.contentId,
          actorUserId: input.actorUserId,
          action: NewsSelectionAuditAction.OVERRIDE_CLEARED,
          reason: input.reason,
          metadataJson: {},
        },
      });

      return true;
    });
  }

  async getSelectionStatus(): Promise<NewsSelectionStatusView> {
    const [active, lastFailure, overrides, audits] = await Promise.all([
      this.prisma.newsSelectionSnapshot.findFirst({
        where: { status: NewsSelectionSnapshotStatus.ACTIVE },
        orderBy: { version: 'desc' },
      }),
      this.prisma.newsSelectionSnapshot.findFirst({
        where: { status: NewsSelectionSnapshotStatus.FAILED },
        orderBy: { version: 'desc' },
      }),
      this.prisma.newsEditorialOverride.findMany({
        where: { active: true },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.newsSelectionAuditEvent.findMany({
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

    return {
      activeSnapshot: active
        ? {
            id: active.id,
            version: active.version,
            ruleVersion: active.ruleVersion,
            refreshIntervalMinutes: active.refreshIntervalMinutes,
            eligibleCount: active.eligibleCount,
            selectedCount: active.selectedCount,
            homeCount: active.homeCount,
            generatedAt: active.generatedAt.toISOString(),
            activatedAt: (active.activatedAt ?? active.createdAt).toISOString(),
          }
        : null,
      lastFailure: lastFailure
        ? {
            id: lastFailure.id,
            version: lastFailure.version,
            errorMessage: lastFailure.errorMessage,
            generatedAt: lastFailure.generatedAt.toISOString(),
          }
        : null,
      activeOverrides: overrides.map((row) => ({
        id: row.id,
        contentId: row.contentId,
        action: row.action,
        position: row.position,
        reason: row.reason,
        actorUserId: row.actorUserId,
        active: row.active,
        expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
        updatedAt: row.updatedAt.toISOString(),
      })),
      recentAuditEvents: audits.map((row) => ({
        id: row.id,
        snapshotId: row.snapshotId,
        contentId: row.contentId,
        actorUserId: row.actorUserId,
        action: row.action,
        reason: row.reason,
        metadata: asObject(row.metadataJson),
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }
}
