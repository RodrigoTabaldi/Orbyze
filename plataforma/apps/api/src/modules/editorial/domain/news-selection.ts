export const MAX_NEWS_SELECTION_SIZE = 50;
export const MAX_HOME_HIGHLIGHTS_SIZE = 6;
export const DEFAULT_SELECTION_REFRESH_MINUTES = 30;
export const NEWS_SELECTION_RULE_VERSION = 'v1';

export type NewsOverrideActionType = 'PIN_HOME' | 'PIN_SELECTION' | 'EXCLUDE';

export interface NewsSelectionWeights {
  readonly relevance: number;
  readonly impact: number;
  readonly recency: number;
  readonly reportingQuality: number;
  readonly audienceInterest: number;
}

export const DEFAULT_NEWS_SELECTION_WEIGHTS: NewsSelectionWeights = {
  relevance: 0.3,
  impact: 0.25,
  recency: 0.2,
  reportingQuality: 0.15,
  audienceInterest: 0.1,
};

export interface NewsSelectionConfig {
  readonly maxSelectionSize: number;
  readonly maxHomeHighlights: number;
  readonly refreshIntervalMinutes: number;
  readonly recencyWindowDays: number;
  readonly minScore: number;
  readonly maxPerTopicHome: number;
  readonly maxPerOrganizationHome: number;
  readonly maxPerEvent: number;
  readonly weights: NewsSelectionWeights;
  readonly ruleVersion: string;
}

export const DEFAULT_NEWS_SELECTION_CONFIG: NewsSelectionConfig = {
  maxSelectionSize: MAX_NEWS_SELECTION_SIZE,
  maxHomeHighlights: MAX_HOME_HIGHLIGHTS_SIZE,
  refreshIntervalMinutes: DEFAULT_SELECTION_REFRESH_MINUTES,
  recencyWindowDays: 30,
  minScore: 20,
  maxPerTopicHome: 2,
  maxPerOrganizationHome: 2,
  maxPerEvent: 1,
  weights: DEFAULT_NEWS_SELECTION_WEIGHTS,
  ruleVersion: NEWS_SELECTION_RULE_VERSION,
};

export interface NewsSelectionCandidate {
  readonly contentId: string;
  readonly slug: string;
  readonly kind: 'ARTICLE' | string;
  readonly status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED' | string;
  readonly articleType: 'news' | 'analysis' | 'editorial_guide' | string;
  readonly title: string;
  readonly summary: string | null;
  readonly topic: string | null;
  readonly publishedAt: Date;
  readonly eventDate: Date | null;
  readonly reviewedAt: Date | null;
  readonly readingMinutes: number | null;
  readonly featured: boolean;
  readonly sourceLabel: string;
  readonly sourceUrl: string | null;
  readonly organization: string;
  readonly eventKey: string;
  readonly imageUrl: string | null;
  readonly imageAlt: string | null;
  readonly imageAuthorized: boolean;
  readonly sourcesCount: number;
  readonly humanReviewed: boolean;
  readonly aiAssisted: boolean;
  readonly isFictional: boolean;
  readonly signals?: {
    readonly relevance?: number | null;
    readonly impact?: number | null;
    readonly audienceInterest?: number | null;
  };
}

export interface NewsEditorialOverrideInput {
  readonly contentId: string;
  readonly action: NewsOverrideActionType;
  readonly position: number | null;
  readonly reason: string;
  readonly actorUserId: string | null;
  readonly expiresAt: Date | null;
}

export interface NewsSelectionScoreBreakdown {
  readonly relevance: number;
  readonly impact: number;
  readonly recency: number;
  readonly reportingQuality: number;
  readonly audienceInterest: number;
  readonly total: number;
  readonly ruleVersion: string;
}

export interface SelectedNewsEntry {
  readonly contentId: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
  readonly topic: string | null;
  readonly readingMinutes: number | null;
  readonly publishedAt: Date;
  readonly eventDate: Date | null;
  readonly reviewedAt: Date | null;
  readonly selectionRank: number;
  readonly homeRank: number | null;
  readonly pinned: boolean;
  readonly overrideAction: NewsOverrideActionType | null;
  readonly scoreTotal: number;
  readonly scoreBreakdown: NewsSelectionScoreBreakdown;
  readonly sourceLabel: string;
  readonly sourceUrl: string | null;
  readonly organization: string;
  readonly eventKey: string;
  readonly imageUrl: string | null;
  readonly imageAlt: string | null;
  readonly imageAuthorized: boolean;
  readonly aiAssisted: boolean;
  readonly humanReviewed: boolean;
}

export interface ComputedNewsSelection {
  readonly ruleVersion: string;
  readonly eligibleCount: number;
  readonly selectedCount: number;
  readonly homeCount: number;
  readonly items: SelectedNewsEntry[];
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
}

export function sanitizeAuthorizedImage(
  imageUrl: string | null | undefined,
  imageAlt: string | null | undefined,
  imageAuthorized: boolean,
): { imageUrl: string | null; imageAlt: string | null; imageAuthorized: boolean } {
  if (!imageAuthorized || typeof imageUrl !== 'string') {
    return { imageUrl: null, imageAlt: null, imageAuthorized: false };
  }
  const trimmed = imageUrl.trim();
  if (!trimmed) {
    return { imageUrl: null, imageAlt: null, imageAuthorized: false };
  }
  const isSafeRelative = trimmed.startsWith('/') && !trimmed.startsWith('//');
  let isSafeHttps = false;
  if (!isSafeRelative) {
    try {
      const parsed = new URL(trimmed);
      isSafeHttps = parsed.protocol === 'https:';
    } catch {
      isSafeHttps = false;
    }
  }
  if (!isSafeRelative && !isSafeHttps) {
    return { imageUrl: null, imageAlt: null, imageAuthorized: false };
  }
  const cleanAlt =
    typeof imageAlt === 'string' && imageAlt.trim().length > 0 ? imageAlt.trim() : null;
  return { imageUrl: trimmed, imageAlt: cleanAlt, imageAuthorized: true };
}

export function sanitizeSourceUrl(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function scoreNewsCandidate(
  candidate: NewsSelectionCandidate,
  config: NewsSelectionConfig,
  now: Date,
): NewsSelectionScoreBreakdown {
  const { weights, recencyWindowDays, ruleVersion } = config;

  // Relevância para IA (conservador se não houver sinal explícito)
  const relevance = clampScore(candidate.signals?.relevance ?? (candidate.topic ? 75 : 55));

  // Impacto prático (conservador se faltar síntese/fontes)
  const impact = clampScore(
    candidate.signals?.impact ??
      (candidate.summary && candidate.summary.trim().length >= 24 ? 65 : 45),
  );

  // Atualidade: decaimento linear na janela configurada
  const refDate = candidate.eventDate ?? candidate.publishedAt;
  const ageMs = Math.max(0, now.getTime() - refDate.getTime());
  const windowMs = Math.max(1, recencyWindowDays) * 24 * 60 * 60 * 1000;
  const recency = clampScore(Math.max(0, 1 - ageMs / windowMs) * 100);

  // Qualidade da apuração: fontes verificáveis + revisão humana
  let qualityBase = 35;
  if (candidate.sourcesCount >= 1) qualityBase += 25;
  if (candidate.sourcesCount >= 2) qualityBase += 10;
  if (candidate.humanReviewed || candidate.reviewedAt !== null) qualityBase += 25;
  if (candidate.isFictional) qualityBase -= 10;
  const reportingQuality = clampScore(qualityBase);

  // Interesse do público
  const audienceInterest = clampScore(
    candidate.signals?.audienceInterest ?? (candidate.featured ? 75 : 55),
  );

  const total = clampScore(
    relevance * weights.relevance +
      impact * weights.impact +
      recency * weights.recency +
      reportingQuality * weights.reportingQuality +
      audienceInterest * weights.audienceInterest,
  );

  return {
    relevance,
    impact,
    recency,
    reportingQuality,
    audienceInterest,
    total,
    ruleVersion,
  };
}

interface ScoredCandidate {
  readonly candidate: NewsSelectionCandidate;
  readonly breakdown: NewsSelectionScoreBreakdown;
  readonly override: NewsEditorialOverrideInput | null;
}

export function compareScoredCandidatesDeterministically(
  a: ScoredCandidate,
  b: ScoredCandidate,
): number {
  if (b.breakdown.total !== a.breakdown.total) {
    return b.breakdown.total - a.breakdown.total;
  }
  const pubDiff = b.candidate.publishedAt.getTime() - a.candidate.publishedAt.getTime();
  if (pubDiff !== 0) {
    return pubDiff;
  }
  const eventA = a.candidate.eventDate ? a.candidate.eventDate.getTime() : 0;
  const eventB = b.candidate.eventDate ? b.candidate.eventDate.getTime() : 0;
  if (eventB !== eventA) {
    return eventB - eventA;
  }
  return a.candidate.contentId.localeCompare(b.candidate.contentId);
}

function isOverrideActive(override: NewsEditorialOverrideInput, now: Date): boolean {
  if (!override.expiresAt) return true;
  return override.expiresAt.getTime() > now.getTime();
}

export function computeNewsSelection(
  candidates: readonly NewsSelectionCandidate[],
  overrides: readonly NewsEditorialOverrideInput[],
  config: NewsSelectionConfig = DEFAULT_NEWS_SELECTION_CONFIG,
  now: Date = new Date(),
): ComputedNewsSelection {
  const overrideByContent = new Map<string, NewsEditorialOverrideInput>();
  for (const ov of overrides) {
    if (isOverrideActive(ov, now)) {
      overrideByContent.set(ov.contentId, ov);
    }
  }

  const windowCutoffMs = now.getTime() - config.recencyWindowDays * 24 * 60 * 60 * 1000;

  // 1. Filtrar apenas notícias publicadas e elegíveis (exclui análises e guias)
  const scoredEligible: ScoredCandidate[] = [];
  for (const candidate of candidates) {
    if (
      candidate.kind !== 'ARTICLE' ||
      candidate.status !== 'PUBLISHED' ||
      candidate.articleType !== 'news'
    ) {
      continue;
    }

    const override = overrideByContent.get(candidate.contentId) ?? null;
    if (override?.action === 'EXCLUDE') {
      continue;
    }

    const isPinned = override?.action === 'PIN_HOME' || override?.action === 'PIN_SELECTION';
    const breakdown = scoreNewsCandidate(candidate, config, now);

    if (!isPinned) {
      if (candidate.publishedAt.getTime() < windowCutoffMs) {
        continue;
      }
      if (breakdown.total < config.minScore) {
        continue;
      }
    }

    scoredEligible.push({ candidate, breakdown, override });
  }

  // 2. Ordenação determinística
  scoredEligible.sort(compareScoredCandidatesDeterministically);

  // 3. Deduplicação por acontecimento (eventKey), mantendo o melhor ranqueado ou fixado
  const eventCounts = new Map<string, number>();
  const deduped: ScoredCandidate[] = [];
  // Primeiro processa fixados para que não sejam bloqueados por um não-fixado do mesmo evento
  const pinnedFirst = [
    ...scoredEligible.filter(
      (item) => item.override?.action === 'PIN_HOME' || item.override?.action === 'PIN_SELECTION',
    ),
    ...scoredEligible.filter(
      (item) => item.override?.action !== 'PIN_HOME' && item.override?.action !== 'PIN_SELECTION',
    ),
  ];

  for (const item of pinnedFirst) {
    const key = item.candidate.eventKey.trim().toLowerCase() || item.candidate.contentId;
    const isPinned =
      item.override?.action === 'PIN_HOME' || item.override?.action === 'PIN_SELECTION';
    const count = eventCounts.get(key) ?? 0;
    if (!isPinned && count >= config.maxPerEvent) {
      continue;
    }
    eventCounts.set(key, count + 1);
    deduped.push(item);
  }

  // Reordena após deduplicação
  deduped.sort(compareScoredCandidatesDeterministically);

  // 4. Montar seleção de até 50 (respeitando PIN_HOME / PIN_SELECTION)
  const max50 = Math.max(0, config.maxSelectionSize);
  const selectedSlots: Array<ScoredCandidate | null> = Array.from({ length: max50 }, () => null);
  const placedIds = new Set<string>();

  const pinnedForSelection = deduped
    .filter(
      (item) => item.override?.action === 'PIN_HOME' || item.override?.action === 'PIN_SELECTION',
    )
    .sort((a, b) => {
      const posA = a.override?.position ?? Number.MAX_SAFE_INTEGER;
      const posB = b.override?.position ?? Number.MAX_SAFE_INTEGER;
      if (posA !== posB) return posA - posB;
      return compareScoredCandidatesDeterministically(a, b);
    });

  // Posicionar itens com posição explícita (1..50)
  for (const item of pinnedForSelection) {
    const reqPos = item.override?.position;
    if (reqPos && reqPos >= 1 && reqPos <= max50 && selectedSlots[reqPos - 1] === null) {
      selectedSlots[reqPos - 1] = item;
      placedIds.add(item.candidate.contentId);
    }
  }
  // Posicionar demais fixados sem posição livre nos primeiros slots vazios
  for (const item of pinnedForSelection) {
    if (placedIds.has(item.candidate.contentId)) continue;
    const emptyIdx = selectedSlots.findIndex((slot) => slot === null);
    if (emptyIdx === -1) break;
    selectedSlots[emptyIdx] = item;
    placedIds.add(item.candidate.contentId);
  }
  // Preencher restante até 50 com os melhores elegíveis
  for (const item of deduped) {
    if (placedIds.has(item.candidate.contentId)) continue;
    const emptyIdx = selectedSlots.findIndex((slot) => slot === null);
    if (emptyIdx === -1) break;
    selectedSlots[emptyIdx] = item;
    placedIds.add(item.candidate.contentId);
  }

  const selected50 = selectedSlots.filter((item): item is ScoredCandidate => item !== null);

  // 5. Selecionar até 6 destaques da Home exclusivamente dentre selected50
  const max6 = Math.min(config.maxHomeHighlights, selected50.length);
  const homeSlots: Array<ScoredCandidate | null> = Array.from({ length: max6 }, () => null);
  const homePlacedIds = new Set<string>();
  const homeTopicCounts = new Map<string, number>();
  const homeOrgCounts = new Map<string, number>();

  const recordHomeDiversity = (item: ScoredCandidate) => {
    const topicKey = (item.candidate.topic ?? 'geral').toLowerCase();
    const orgKey = item.candidate.organization.trim().toLowerCase();
    homeTopicCounts.set(topicKey, (homeTopicCounts.get(topicKey) ?? 0) + 1);
    homeOrgCounts.set(orgKey, (homeOrgCounts.get(orgKey) ?? 0) + 1);
  };

  const canPlaceOnHomeWithDiversity = (item: ScoredCandidate): boolean => {
    const topicKey = (item.candidate.topic ?? 'geral').toLowerCase();
    const orgKey = item.candidate.organization.trim().toLowerCase();
    if ((homeTopicCounts.get(topicKey) ?? 0) >= config.maxPerTopicHome) {
      return false;
    }
    if ((homeOrgCounts.get(orgKey) ?? 0) >= config.maxPerOrganizationHome) {
      return false;
    }
    return true;
  };

  const pinnedHome = selected50
    .filter((item) => item.override?.action === 'PIN_HOME')
    .sort((a, b) => {
      const posA = a.override?.position ?? Number.MAX_SAFE_INTEGER;
      const posB = b.override?.position ?? Number.MAX_SAFE_INTEGER;
      if (posA !== posB) return posA - posB;
      return compareScoredCandidatesDeterministically(a, b);
    });

  for (const item of pinnedHome) {
    const reqPos = item.override?.position;
    if (reqPos && reqPos >= 1 && reqPos <= max6 && homeSlots[reqPos - 1] === null) {
      homeSlots[reqPos - 1] = item;
      homePlacedIds.add(item.candidate.contentId);
      recordHomeDiversity(item);
    }
  }
  for (const item of pinnedHome) {
    if (homePlacedIds.has(item.candidate.contentId)) continue;
    const emptyIdx = homeSlots.findIndex((slot) => slot === null);
    if (emptyIdx === -1) break;
    homeSlots[emptyIdx] = item;
    homePlacedIds.add(item.candidate.contentId);
    recordHomeDiversity(item);
  }

  for (const item of selected50) {
    if (homePlacedIds.has(item.candidate.contentId)) continue;
    const emptyIdx = homeSlots.findIndex((slot) => slot === null);
    if (emptyIdx === -1) break;
    if (!canPlaceOnHomeWithDiversity(item)) {
      continue;
    }
    homeSlots[emptyIdx] = item;
    homePlacedIds.add(item.candidate.contentId);
    recordHomeDiversity(item);
  }

  const homeRankByContentId = new Map<string, number>();
  let nextHomeRank = 1;
  for (const slot of homeSlots) {
    if (slot) {
      homeRankByContentId.set(slot.candidate.contentId, nextHomeRank);
      nextHomeRank += 1;
    }
  }

  const items: SelectedNewsEntry[] = selected50.map((item, idx) => {
    const safeImage = sanitizeAuthorizedImage(
      item.candidate.imageUrl,
      item.candidate.imageAlt,
      item.candidate.imageAuthorized,
    );
    return {
      contentId: item.candidate.contentId,
      slug: item.candidate.slug,
      title: item.candidate.title,
      summary: item.candidate.summary,
      topic: item.candidate.topic,
      readingMinutes: item.candidate.readingMinutes,
      publishedAt: item.candidate.publishedAt,
      eventDate: item.candidate.eventDate,
      reviewedAt: item.candidate.reviewedAt,
      selectionRank: idx + 1,
      homeRank: homeRankByContentId.get(item.candidate.contentId) ?? null,
      pinned: item.override?.action === 'PIN_HOME' || item.override?.action === 'PIN_SELECTION',
      overrideAction: item.override?.action ?? null,
      scoreTotal: item.breakdown.total,
      scoreBreakdown: item.breakdown,
      sourceLabel: item.candidate.sourceLabel,
      sourceUrl: sanitizeSourceUrl(item.candidate.sourceUrl),
      organization: item.candidate.organization,
      eventKey: item.candidate.eventKey,
      imageUrl: safeImage.imageUrl,
      imageAlt: safeImage.imageAlt,
      imageAuthorized: safeImage.imageAuthorized,
      aiAssisted: item.candidate.aiAssisted,
      humanReviewed: item.candidate.humanReviewed,
    };
  });

  return {
    ruleVersion: config.ruleVersion,
    eligibleCount: deduped.length,
    selectedCount: items.length,
    homeCount: homeRankByContentId.size,
    items,
  };
}
