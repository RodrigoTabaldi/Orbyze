import { ApiDomainError } from '../../../common/api-error.js';
import {
  DEFAULT_NEWS_SELECTION_CONFIG,
  DEFAULT_SELECTION_REFRESH_MINUTES,
  MAX_HOME_HIGHLIGHTS_SIZE,
  MAX_NEWS_SELECTION_SIZE,
  computeNewsSelection,
  type NewsOverrideActionType,
  type NewsSelectionConfig,
} from '../domain/news-selection.js';
import type { WebRevalidationPort } from './editorial-admin.port.js';
import type {
  ActiveNewsSelectionView,
  NewsSelectionOverrideRecord,
  NewsSelectionRepository,
  NewsSelectionStatusView,
  PublicNewsSelectionItem,
} from './news-selection.port.js';

export interface PublicNewsSelectionResponse {
  readonly version: number;
  readonly ruleVersion: string;
  readonly refreshIntervalMinutes: number;
  readonly generatedAt: string;
  readonly totalSelected: number;
  readonly items: PublicNewsSelectionItem[];
  readonly homeHighlights: PublicNewsSelectionItem[];
  readonly nextCursor: string | null;
}

export interface PublicHomeNewsResponse {
  readonly version: number;
  readonly generatedAt: string;
  readonly items: PublicNewsSelectionItem[];
}

export interface RecomputeNewsSelectionResult {
  readonly ok: boolean;
  readonly snapshot: ActiveNewsSelectionView | null;
  readonly preservedPrevious: boolean;
  readonly errorMessage: string | null;
}

export class NewsSelectionUseCases {
  private readonly config: NewsSelectionConfig;
  private inFlightRecompute: Promise<RecomputeNewsSelectionResult> | null = null;

  constructor(
    private readonly repository: NewsSelectionRepository,
    private readonly webRevalidationPort?: WebRevalidationPort,
    options?: {
      readonly refreshIntervalMinutes?: number;
    },
  ) {
    const refreshMinutes =
      options?.refreshIntervalMinutes && options.refreshIntervalMinutes > 0
        ? options.refreshIntervalMinutes
        : DEFAULT_SELECTION_REFRESH_MINUTES;
    this.config = {
      ...DEFAULT_NEWS_SELECTION_CONFIG,
      refreshIntervalMinutes: refreshMinutes,
    };
  }

  getRefreshIntervalMinutes(): number {
    return this.config.refreshIntervalMinutes;
  }

  async recomputeSelection(
    options: {
      readonly actorUserId?: string | null;
      readonly reason?: string | null;
      readonly now?: Date;
    } = {},
  ): Promise<RecomputeNewsSelectionResult> {
    if (this.inFlightRecompute) {
      return this.inFlightRecompute;
    }

    const run = this.executeRecompute(options).finally(() => {
      this.inFlightRecompute = null;
    });
    this.inFlightRecompute = run;
    return run;
  }

  private async executeRecompute(options: {
    readonly actorUserId?: string | null;
    readonly reason?: string | null;
    readonly now?: Date;
  }): Promise<RecomputeNewsSelectionResult> {
    const now = options.now ?? new Date();
    try {
      const [candidates, overrides] = await Promise.all([
        this.repository.loadPublishedNewsCandidates(),
        this.repository.loadActiveOverrides(now),
      ]);

      const computed = computeNewsSelection(candidates, overrides, this.config, now);
      const snapshot = await this.repository.publishSelectionSnapshotAtomically({
        computed,
        refreshIntervalMinutes: this.config.refreshIntervalMinutes,
        generatedAt: now,
        actorUserId: options.actorUserId ?? null,
        reason: options.reason ?? null,
      });

      if (this.webRevalidationPort) {
        await this.webRevalidationPort
          .revalidateContent({
            eventId: `news_sel_${snapshot.version}`,
            eventType: 'ContentPublished',
            contentId: snapshot.snapshotId,
            kind: 'ARTICLE',
            slug: 'radar-selection',
          })
          .catch(() => {
            // Revalidação web é best-effort; não invalida snapshot já persistido.
          });
      }

      return {
        ok: true,
        snapshot,
        preservedPrevious: false,
        errorMessage: null,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Falha desconhecida ao recalcular seleção.';

      await this.repository
        .recordSelectionFailure({
          ruleVersion: this.config.ruleVersion,
          refreshIntervalMinutes: this.config.refreshIntervalMinutes,
          errorMessage: message,
          generatedAt: now,
        })
        .catch(() => {});

      const previous = await this.repository.getActiveSelection().catch(() => null);
      return {
        ok: false,
        snapshot: previous,
        preservedPrevious: previous !== null,
        errorMessage: message,
      };
    }
  }

  private async getOrInitializeActiveSelection(): Promise<ActiveNewsSelectionView> {
    const active = await this.repository.getActiveSelection();
    if (active) {
      return active;
    }

    const result = await this.recomputeSelection({ reason: 'initial_cold_start' });
    if (result.snapshot) {
      return result.snapshot;
    }

    return {
      snapshotId: 'empty',
      version: 0,
      ruleVersion: this.config.ruleVersion,
      refreshIntervalMinutes: this.config.refreshIntervalMinutes,
      generatedAt: new Date().toISOString(),
      activatedAt: new Date().toISOString(),
      eligibleCount: 0,
      selectedCount: 0,
      homeCount: 0,
      items: [],
    };
  }

  async getPublicNewsSelection(
    query: {
      readonly topic?: string | null;
      readonly limit?: number;
      readonly offset?: number;
    } = {},
  ): Promise<PublicNewsSelectionResponse> {
    const active = await this.getOrInitializeActiveSelection();
    const normalizedTopic = query.topic?.trim().toLowerCase() || null;

    const filtered = normalizedTopic
      ? active.items.filter((item) => (item.topic ?? '').toLowerCase() === normalizedTopic)
      : active.items;

    const limit = Math.min(
      Math.max(query.limit ?? MAX_NEWS_SELECTION_SIZE, 1),
      MAX_NEWS_SELECTION_SIZE,
    );
    const offset = Math.max(query.offset ?? 0, 0);
    const pageItems = filtered.slice(offset, offset + limit);
    const nextOffset =
      offset + pageItems.length < filtered.length ? offset + pageItems.length : null;

    const homeHighlights = active.items
      .filter((item) => item.homeRank !== null)
      .sort((a, b) => (a.homeRank ?? 999) - (b.homeRank ?? 999))
      .slice(0, MAX_HOME_HIGHLIGHTS_SIZE);

    return {
      version: active.version,
      ruleVersion: active.ruleVersion,
      refreshIntervalMinutes: active.refreshIntervalMinutes,
      generatedAt: active.generatedAt,
      totalSelected: filtered.length,
      items: pageItems,
      homeHighlights,
      nextCursor: nextOffset !== null ? String(nextOffset) : null,
    };
  }

  async getPublicHomeNews(): Promise<PublicHomeNewsResponse> {
    const active = await this.getOrInitializeActiveSelection();
    const homeHighlights = active.items
      .filter((item) => item.homeRank !== null)
      .sort((a, b) => (a.homeRank ?? 999) - (b.homeRank ?? 999))
      .slice(0, MAX_HOME_HIGHLIGHTS_SIZE);

    return {
      version: active.version,
      generatedAt: active.generatedAt,
      items: homeHighlights,
    };
  }

  async withdrawContentFromSelection(input: {
    readonly contentId: string;
    readonly actorUserId?: string | null;
    readonly reason?: string | null;
  }): Promise<boolean> {
    const result = await this.repository.withdrawContentFromActiveSelection(input);
    if (result.withdrawn && this.webRevalidationPort) {
      await this.webRevalidationPort
        .revalidateContent({
          eventId: `news_withdraw_${input.contentId}_${Date.now()}`,
          eventType: 'ContentArchived',
          contentId: input.contentId,
          kind: 'ARTICLE',
          slug: result.slug ?? input.contentId,
        })
        .catch(() => {});
    }
    return result.withdrawn;
  }

  async setEditorialOverride(input: {
    readonly contentId: string;
    readonly action: NewsOverrideActionType;
    readonly position: number | null;
    readonly reason: string;
    readonly actorUserId: string;
    readonly expiresAt?: Date | null;
  }): Promise<{ override: NewsSelectionOverrideRecord; recompute: RecomputeNewsSelectionResult }> {
    const reason = input.reason.trim();
    if (reason.length < 3) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'INVALID_OVERRIDE_REASON',
        message: 'Informe uma justificativa editorial com pelo menos 3 caracteres.',
        details: [{ field: 'reason', message: 'Justificativa obrigatória.' }],
      });
    }

    if (input.action === 'EXCLUDE' && input.position !== null) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'INVALID_OVERRIDE_POSITION',
        message: 'Exclusão não aceita posição.',
        details: [{ field: 'position', message: 'Deixe position nulo ao excluir.' }],
      });
    }

    if (
      input.action === 'PIN_HOME' &&
      input.position !== null &&
      (input.position < 1 || input.position > MAX_HOME_HIGHLIGHTS_SIZE)
    ) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'INVALID_OVERRIDE_POSITION',
        message: `Posição na página inicial deve ser entre 1 e ${MAX_HOME_HIGHLIGHTS_SIZE}.`,
        details: [{ field: 'position', message: 'Use de 1 a 6.' }],
      });
    }

    if (
      input.action === 'PIN_SELECTION' &&
      input.position !== null &&
      (input.position < 1 || input.position > MAX_NEWS_SELECTION_SIZE)
    ) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'INVALID_OVERRIDE_POSITION',
        message: `Posição na seleção deve ser entre 1 e ${MAX_NEWS_SELECTION_SIZE}.`,
        details: [{ field: 'position', message: 'Use de 1 a 50.' }],
      });
    }

    const override = await this.repository.upsertEditorialOverride({
      contentId: input.contentId,
      action: input.action,
      position: input.position,
      reason,
      actorUserId: input.actorUserId,
      expiresAt: input.expiresAt ?? null,
    });

    const recompute = await this.recomputeSelection({
      actorUserId: input.actorUserId,
      reason: `override:${input.action}:${input.contentId}`,
    });

    return { override, recompute };
  }

  async clearEditorialOverride(input: {
    readonly contentId: string;
    readonly actorUserId: string;
    readonly reason: string;
  }): Promise<{ cleared: boolean; recompute: RecomputeNewsSelectionResult }> {
    const reason = input.reason.trim();
    if (reason.length < 3) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'INVALID_OVERRIDE_REASON',
        message: 'Informe uma justificativa editorial com pelo menos 3 caracteres.',
        details: [{ field: 'reason', message: 'Justificativa obrigatória.' }],
      });
    }

    const cleared = await this.repository.clearEditorialOverride({
      contentId: input.contentId,
      actorUserId: input.actorUserId,
      reason,
    });

    const recompute = await this.recomputeSelection({
      actorUserId: input.actorUserId,
      reason: `override_cleared:${input.contentId}`,
    });

    return { cleared, recompute };
  }

  async getSelectionStatus(): Promise<NewsSelectionStatusView> {
    return this.repository.getSelectionStatus();
  }
}
