import crypto from 'node:crypto';
import { ApiDomainError } from '../../../common/api-error.js';
import {
  assessMetadataSufficiency,
  buildClusterKey,
  classifyTopicDeterministically,
  computeTitleTokenSimilarity,
  evaluateExplainableScore,
  normalizeTriageTitle,
  normalizeTriageUrl,
  validateAiDraftOutput,
  validateScoringConfigWeights,
  type RadarAiDraft,
  type RadarAiPrepStatus,
  type RadarEventCluster,
  type RadarItemTriage,
  type RadarScoringConfig,
  type RadarTriageAuditEvent,
  type RadarTriageDecision,
} from '../domain/radar-triage.entity.js';
import type {
  RadarClusterCandidate,
  RadarTriageAiClient,
  RadarTriageRepository,
  RadarTriageWithContext,
  SaveTriageResultInput,
} from './radar-triage.port.js';

export interface TriageBatchInput {
  readonly itemIds?: readonly string[];
  readonly sourceId?: string;
  readonly onlyUntriaged?: boolean;
  readonly limit?: number;
  readonly enableAi?: boolean;
  readonly maxAiItemsPerBatch?: number;
  readonly maxCostCentsPerBatch?: number;
  readonly maxCostCentsPerItem?: number;
  readonly aiTimeoutMs?: number;
  readonly actorUserId?: string | null;
  readonly requestId?: string | null;
  readonly now?: Date;
}

export interface TriageBatchSummary {
  readonly processedCount: number;
  readonly readyForReviewCount: number;
  readonly needsInvestigationCount: number;
  readonly duplicateCount: number;
  readonly discardedCount: number;
  readonly aiGeneratedCount: number;
  readonly aiFallbackCount: number;
  readonly aiBlockedByRightsCount: number;
  readonly totalEstimatedCostCents: number;
  readonly items: readonly RadarItemTriage[];
}

export class RadarTriageUseCases {
  constructor(
    private readonly repository: RadarTriageRepository,
    private readonly aiClient?: RadarTriageAiClient,
  ) {}

  async getActiveScoringConfig(): Promise<RadarScoringConfig> {
    return this.repository.getActiveScoringConfig();
  }

  async updateScoringConfig(
    input: {
      readonly version: string;
      readonly relevanceWeight: number;
      readonly impactWeight: number;
      readonly recencyWeight: number;
      readonly reportingQualityWeight: number;
      readonly audienceInterestWeight: number;
      readonly minScoreThreshold: number;
      readonly recencyWindowHours: number;
      readonly clusterWindowHours: number;
      readonly clusterSimilarityThreshold: number;
      readonly reason?: string | null;
    },
    actor: { readonly userId: string; readonly requestId?: string | null },
  ): Promise<RadarScoringConfig> {
    const version = input.version.trim();
    if (version.length < 2 || version.length > 40) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: 'Versão de regras inválida (2..40 caracteres).',
        statusCode: 400,
      });
    }

    const validation = validateScoringConfigWeights(input);
    if (!validation.valid) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: validation.message,
        statusCode: 400,
      });
    }

    return this.repository.saveScoringConfig({
      config: {
        id: `cfg_${crypto.randomUUID()}`,
        version,
        isActive: true,
        relevanceWeight: input.relevanceWeight,
        impactWeight: input.impactWeight,
        recencyWeight: input.recencyWeight,
        reportingQualityWeight: input.reportingQualityWeight,
        audienceInterestWeight: input.audienceInterestWeight,
        minScoreThreshold: input.minScoreThreshold,
        recencyWindowHours: input.recencyWindowHours,
        clusterWindowHours: input.clusterWindowHours,
        clusterSimilarityThreshold: input.clusterSimilarityThreshold,
        createdByUserId: actor.userId,
      },
      actorUserId: actor.userId,
      requestId: actor.requestId ?? null,
      reason: input.reason?.trim() || null,
    });
  }

  async triageCollectedItems(input: TriageBatchInput = {}): Promise<TriageBatchSummary> {
    const now = input.now ?? new Date();
    const config = await this.repository.getActiveScoringConfig();
    const candidates = await this.repository.listCollectedItemsForTriage({
      itemIds: input.itemIds,
      sourceId: input.sourceId,
      onlyUntriaged: input.onlyUntriaged ?? true,
      limit: Math.min(Math.max(input.limit ?? 50, 1), 200),
    });

    const clusterSince = new Date(now.getTime() - config.clusterWindowHours * 3_600_000);
    const mutableClusters: RadarClusterCandidate[] =
      await this.repository.listRecentClusters(clusterSince);

    const maxAiItems = input.maxAiItemsPerBatch ?? 10;
    const maxCostPerItem = input.maxCostCentsPerItem ?? 5;
    let remainingCostCents = input.maxCostCentsPerBatch ?? 50;
    let aiCallsUsed = 0;

    let readyForReviewCount = 0;
    let needsInvestigationCount = 0;
    let duplicateCount = 0;
    let discardedCount = 0;
    let aiGeneratedCount = 0;
    let aiFallbackCount = 0;
    let aiBlockedByRightsCount = 0;
    let totalEstimatedCostCents = 0;
    const savedItems: RadarItemTriage[] = [];

    for (const { item, source } of candidates) {
      const { normalizedTitle, tokens } = normalizeTriageTitle(item.title);
      const normalizedUrl = normalizeTriageUrl(item.canonicalUrl);
      const { sufficiency, missingDataFlags, excerptText } = assessMetadataSufficiency({
        title: item.title,
        publishedAtSource: item.publishedAtSource,
        rawMetadataJson: item.rawMetadataJson,
      });
      const classifiedTopic = classifyTopicDeterministically({
        normalizedTitle,
        excerptText,
        sourceTopics: source.topics,
      });

      // Busca duplicata exata por URL normalizada ou agrupamento por similaridade de título.
      let matchedCluster: RadarClusterCandidate | null = null;
      let duplicateOfItemId: string | null = null;
      let bestSimilarity = 0;

      for (const candidateCluster of mutableClusters) {
        const exactUrlMatch = candidateCluster.items.find(
          (existing) =>
            existing.collectedItemId !== item.id && existing.normalizedUrl === normalizedUrl,
        );
        if (exactUrlMatch) {
          matchedCluster = candidateCluster;
          duplicateOfItemId = exactUrlMatch.collectedItemId;
          bestSimilarity = 1;
          break;
        }

        for (const existing of candidateCluster.items) {
          if (existing.collectedItemId === item.id) {
            continue;
          }
          const similarity = computeTitleTokenSimilarity(tokens, existing.titleTokens);
          if (similarity >= config.clusterSimilarityThreshold && similarity > bestSimilarity) {
            bestSimilarity = similarity;
            matchedCluster = candidateCluster;
            if (existing.sourceId === item.sourceId && similarity >= 0.9) {
              duplicateOfItemId = existing.collectedItemId;
            } else {
              duplicateOfItemId = null;
            }
          }
        }
      }

      const isDuplicate = duplicateOfItemId !== null;
      const distinctSourceIds = new Set<string>([item.sourceId]);
      const allowedUrlsSet = new Set<string>([item.canonicalUrl]);
      if (matchedCluster) {
        for (const existing of matchedCluster.items) {
          distinctSourceIds.add(existing.sourceId);
          allowedUrlsSet.add(existing.normalizedUrl);
        }
      }

      const scored = evaluateExplainableScore({
        normalizedTitle,
        excerptText,
        canonicalUrl: item.canonicalUrl,
        publishedAtSource: item.publishedAtSource,
        firstCollectedAt: item.firstCollectedAt,
        source,
        sufficiency,
        missingDataFlags,
        distinctSourceCountInCluster: distinctSourceIds.size,
        config,
        now,
      });

      let decision: RadarTriageDecision;
      let decisionReason: string;
      if (isDuplicate) {
        decision = 'DUPLICATE';
        decisionReason = `Duplicata identificada em relação à pauta ${duplicateOfItemId}.`;
        duplicateCount += 1;
      } else if (!scored.isTechOrAiRelevant) {
        decision = 'DISCARDED';
        decisionReason =
          'Conteúdo descartado: fora da área de tecnologia e inteligência artificial.';
        discardedCount += 1;
      } else if (sufficiency === 'INSUFFICIENT') {
        decision = 'NEEDS_INVESTIGATION';
        decisionReason =
          'Metadados insuficientes (apenas título/URL); requer apuração editorial antes de qualquer rascunho.';
        needsInvestigationCount += 1;
      } else if (scored.totalScore >= config.minScoreThreshold) {
        decision = 'READY_FOR_REVIEW';
        decisionReason = `Pontuação ${scored.totalScore} atingiu corte mínimo (${config.minScoreThreshold}).`;
        readyForReviewCount += 1;
      } else {
        decision = 'DISCARDED';
        decisionReason = `Pontuação ${scored.totalScore} abaixo do corte mínimo (${config.minScoreThreshold}).`;
        discardedCount += 1;
      }

      // Preparação opcional por IA — nunca bloqueia triagem e respeita direitos + evidência.
      let aiStatus: RadarAiPrepStatus = 'NOT_REQUESTED';
      let aiModelVersion: string | null = null;
      let aiPromptVersion: string | null = null;
      let aiEstimatedCostCents = 0;
      let aiDraftJson: RadarAiDraft | null = null;
      let aiLimitationReason: string | null = null;
      const auditEvents: SaveTriageResultInput['auditEvents'][number][] = [];

      const shouldAttemptAi =
        (input.enableAi ?? true) && !isDuplicate && decision !== 'DISCARDED' && this.aiClient;

      if (shouldAttemptAi && this.aiClient) {
        if (
          source.rights.allowSendToAi !== 'ALLOWED' ||
          source.rights.allowSummarize !== 'ALLOWED'
        ) {
          aiStatus = 'BLOCKED_BY_RIGHTS';
          aiLimitationReason =
            'Política de direitos da fonte não autoriza envio para IA ou resumo automático.';
          aiBlockedByRightsCount += 1;
        } else if (sufficiency === 'INSUFFICIENT') {
          aiStatus = 'INSUFFICIENT_EVIDENCE';
          aiLimitationReason =
            'Apenas metadados básicos disponíveis; não é permitido gerar reportagem factual completa.';
        } else if (aiCallsUsed < maxAiItems && remainingCostCents >= maxCostPerItem) {
          aiCallsUsed += 1;
          const aiResult = await this.aiClient.generateDraft({
            itemId: item.id,
            title: item.title,
            excerpt: excerptText,
            sourceName: source.name,
            canonicalUrl: item.canonicalUrl,
            allowedSourceUrls: [...allowedUrlsSet],
            classifiedTopic,
            metadataSufficiency: sufficiency,
            maxCostCents: maxCostPerItem,
            timeoutMs: input.aiTimeoutMs ?? 5000,
          });
          aiModelVersion = aiResult.modelVersion;
          aiPromptVersion = aiResult.promptVersion;
          aiEstimatedCostCents = aiResult.estimatedCostCents;
          totalEstimatedCostCents += aiResult.estimatedCostCents;
          remainingCostCents = Math.max(0, remainingCostCents - aiResult.estimatedCostCents);

          if (aiResult.status === 'generated' && aiResult.draft) {
            const draftCheck = validateAiDraftOutput(aiResult.draft, [...allowedUrlsSet]);
            if (draftCheck.valid) {
              aiStatus = 'GENERATED';
              aiDraftJson = draftCheck.draft;
              aiGeneratedCount += 1;
            } else {
              aiStatus = 'INVALID_OUTPUT';
              aiLimitationReason = draftCheck.reason;
              aiFallbackCount += 1;
            }
          } else {
            aiFallbackCount += 1;
            aiLimitationReason = aiResult.reason ?? 'fallback';
            if (aiResult.reason === 'provider_disabled') {
              aiStatus = 'FALLBACK_DISABLED';
            } else if (aiResult.reason === 'insufficient_evidence') {
              aiStatus = 'INSUFFICIENT_EVIDENCE';
            } else if (
              aiResult.reason === 'unverified_source_link' ||
              aiResult.reason === 'unverified_claim_url' ||
              aiResult.reason === 'missing_grounded_claims' ||
              aiResult.reason === 'invalid_output'
            ) {
              aiStatus = 'INVALID_OUTPUT';
            } else {
              aiStatus = 'FALLBACK_ERROR';
            }
          }
        }
      }

      const triageId = `tri_${crypto.randomUUID()}`;
      const clusterId = matchedCluster ? matchedCluster.cluster.id : `clu_${crypto.randomUUID()}`;
      const clusterMode: SaveTriageResultInput['clusterMode'] = matchedCluster
        ? {
            kind: 'ATTACH',
            clusterId,
            primaryTopic: matchedCluster.cluster.primaryTopic ?? classifiedTopic,
            lastSeenAt: now.toISOString(),
            itemCount: matchedCluster.items.length + 1,
            distinctSourceCount: distinctSourceIds.size,
            highestScore: Math.max(matchedCluster.cluster.highestScore, scored.totalScore),
          }
        : {
            kind: 'CREATE',
            cluster: {
              id: clusterId,
              clusterKey: `${buildClusterKey(normalizedTitle, classifiedTopic)}_${clusterId.slice(-6)}`,
              canonicalTitle: item.title,
              normalizedTitle,
              primaryTopic: classifiedTopic,
              leadItemId: item.id,
              itemCount: 1,
              distinctSourceCount: 1,
              highestScore: scored.totalScore,
              isManuallyAdjusted: false,
              firstSeenAt: item.publishedAtSource ?? item.firstCollectedAt,
              lastSeenAt: now.toISOString(),
            },
          };

      auditEvents.push({
        id: `taud_${crypto.randomUUID()}`,
        triageId,
        clusterId,
        actorUserId: input.actorUserId ?? null,
        action: 'TRIAGED',
        reason: decisionReason,
        requestId: input.requestId ?? null,
        beforeJson: { collectedStatus: item.status },
        afterJson: {
          decision,
          totalScore: scored.totalScore,
          rulesVersion: config.version,
          aiStatus,
          isDuplicate,
        },
      });

      if (aiStatus === 'GENERATED') {
        auditEvents.push({
          id: `taud_${crypto.randomUUID()}`,
          triageId,
          clusterId,
          actorUserId: input.actorUserId ?? null,
          action: 'AI_DRAFT_GENERATED',
          reason: `Rascunho gerado (${aiModelVersion ?? 'adaptador'}, ${aiPromptVersion ?? 'v1'}).`,
          requestId: input.requestId ?? null,
          beforeJson: {},
          afterJson: { aiModelVersion, aiPromptVersion, aiEstimatedCostCents },
        });
      } else if (aiStatus === 'INVALID_OUTPUT') {
        auditEvents.push({
          id: `taud_${crypto.randomUUID()}`,
          triageId,
          clusterId,
          actorUserId: input.actorUserId ?? null,
          action: 'AI_DRAFT_REJECTED',
          reason: aiLimitationReason,
          requestId: input.requestId ?? null,
          beforeJson: {},
          afterJson: { aiModelVersion, aiPromptVersion, reason: aiLimitationReason },
        });
      }

      const nextCollectedStatus =
        decision === 'DISCARDED' || decision === 'DUPLICATE' ? 'DISCARDED' : 'READY_FOR_TRIAGE';

      const saved = await this.repository.saveTriageResult({
        collectedItemId: item.id,
        nextCollectedStatus,
        clusterMode,
        triage: {
          id: triageId,
          collectedItemId: item.id,
          clusterId,
          rulesVersion: config.version,
          normalizedTitle,
          normalizedUrl,
          titleTokens: tokens,
          classifiedTopic,
          metadataSufficiency: sufficiency,
          missingDataFlags,
          isDuplicate,
          duplicateOfItemId,
          decision,
          decisionReason,
          totalScore: scored.totalScore,
          relevanceScore: scored.relevanceScore,
          impactScore: scored.impactScore,
          recencyScore: scored.recencyScore,
          reportingQualityScore: scored.reportingQualityScore,
          audienceInterestScore: scored.audienceInterestScore,
          scoreBreakdownJson: scored.breakdown,
          scoreRationale: scored.rationale,
          tieBreakerKey: scored.tieBreakerKey,
          aiStatus,
          aiModelVersion,
          aiPromptVersion,
          aiEstimatedCostCents,
          aiDraftJson,
          aiLimitationReason,
          isManuallyOverridden: false,
        },
        auditEvents,
      });

      savedItems.push(saved);

      // Atualiza lista em memória para que itens seguintes no mesmo lote possam agrupar entre si.
      if (matchedCluster) {
        matchedCluster = {
          cluster: {
            ...matchedCluster.cluster,
            itemCount: matchedCluster.items.length + 1,
            distinctSourceCount: distinctSourceIds.size,
            highestScore: Math.max(matchedCluster.cluster.highestScore, scored.totalScore),
          },
          items: [
            ...matchedCluster.items,
            {
              collectedItemId: item.id,
              sourceId: item.sourceId,
              normalizedUrl,
              titleTokens: tokens,
              publishedAtSource: item.publishedAtSource,
            },
          ],
        };
        const idx = mutableClusters.findIndex((c) => c.cluster.id === matchedCluster!.cluster.id);
        if (idx >= 0) {
          mutableClusters[idx] = matchedCluster;
        }
      } else {
        mutableClusters.push({
          cluster: {
            id: clusterId,
            clusterKey: `${buildClusterKey(normalizedTitle, classifiedTopic)}_${clusterId.slice(-6)}`,
            canonicalTitle: item.title,
            normalizedTitle,
            primaryTopic: classifiedTopic,
            leadItemId: item.id,
            itemCount: 1,
            distinctSourceCount: 1,
            highestScore: scored.totalScore,
            isManuallyAdjusted: false,
            firstSeenAt: item.publishedAtSource ?? item.firstCollectedAt,
            lastSeenAt: now.toISOString(),
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
          },
          items: [
            {
              collectedItemId: item.id,
              sourceId: item.sourceId,
              normalizedUrl,
              titleTokens: tokens,
              publishedAtSource: item.publishedAtSource,
            },
          ],
        });
      }
    }

    return {
      processedCount: savedItems.length,
      readyForReviewCount,
      needsInvestigationCount,
      duplicateCount,
      discardedCount,
      aiGeneratedCount,
      aiFallbackCount,
      aiBlockedByRightsCount,
      totalEstimatedCostCents,
      items: savedItems,
    };
  }

  async listTriages(
    filter: {
      readonly decision?: RadarTriageDecision;
      readonly clusterId?: string;
      readonly topic?: string;
      readonly limit?: number;
    } = {},
  ): Promise<RadarTriageWithContext[]> {
    return this.repository.listTriages(filter);
  }

  async getTriageByItemId(collectedItemId: string): Promise<RadarTriageWithContext> {
    const found = await this.repository.findTriageByItemId(collectedItemId);
    if (!found) {
      throw new ApiDomainError({
        code: 'RADAR_TRIAGE_NOT_FOUND',
        message: 'Triagem da pauta não encontrada.',
        statusCode: 404,
      });
    }
    return found;
  }

  async listClusters(filter: { readonly limit?: number } = {}): Promise<RadarEventCluster[]> {
    return this.repository.listClusters(filter);
  }

  async moveItemToCluster(
    collectedItemId: string,
    targetClusterId: string,
    reason: string,
    actor: { readonly userId: string; readonly requestId?: string | null },
  ): Promise<RadarTriageWithContext> {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message:
          'Informe uma justificativa com pelo menos 3 caracteres para alterar o agrupamento.',
        statusCode: 400,
      });
    }
    const targetCluster = await this.repository.findClusterById(targetClusterId);
    if (!targetCluster) {
      throw new ApiDomainError({
        code: 'RADAR_CLUSTER_NOT_FOUND',
        message: 'Agrupamento de destino não encontrado.',
        statusCode: 404,
      });
    }
    return this.repository.moveItemToCluster({
      collectedItemId,
      targetClusterId,
      actorUserId: actor.userId,
      reason: trimmedReason,
      requestId: actor.requestId ?? null,
    });
  }

  async splitItemToNewCluster(
    collectedItemId: string,
    reason: string,
    actor: { readonly userId: string; readonly requestId?: string | null },
  ): Promise<RadarTriageWithContext> {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message:
          'Informe uma justificativa com pelo menos 3 caracteres para separar o agrupamento.',
        statusCode: 400,
      });
    }
    const existing = await this.getTriageByItemId(collectedItemId);
    const newClusterId = `clu_${crypto.randomUUID()}`;
    const newClusterKey = `${buildClusterKey(
      existing.triage.normalizedTitle,
      existing.triage.classifiedTopic,
    )}_${newClusterId.slice(-6)}`;

    return this.repository.splitItemToNewCluster({
      collectedItemId,
      newClusterId,
      newClusterKey,
      actorUserId: actor.userId,
      reason: trimmedReason,
      requestId: actor.requestId ?? null,
    });
  }

  async mergeClusters(
    sourceClusterId: string,
    targetClusterId: string,
    reason: string,
    actor: { readonly userId: string; readonly requestId?: string | null },
  ): Promise<RadarEventCluster> {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: 'Informe uma justificativa com pelo menos 3 caracteres para unir agrupamentos.',
        statusCode: 400,
      });
    }
    if (sourceClusterId === targetClusterId) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message: 'Agrupamento de origem e destino devem ser diferentes.',
        statusCode: 400,
      });
    }
    return this.repository.mergeClusters({
      sourceClusterId,
      targetClusterId,
      actorUserId: actor.userId,
      reason: trimmedReason,
      requestId: actor.requestId ?? null,
    });
  }

  async overrideDecision(
    collectedItemId: string,
    decision: RadarTriageDecision,
    reason: string,
    actor: { readonly userId: string; readonly requestId?: string | null },
  ): Promise<RadarTriageWithContext> {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new ApiDomainError({
        code: 'VALIDATION_ERROR',
        message:
          'Informe uma justificativa com pelo menos 3 caracteres para sobrescrever a decisão.',
        statusCode: 400,
      });
    }
    return this.repository.overrideDecision({
      collectedItemId,
      decision,
      reason: trimmedReason,
      actorUserId: actor.userId,
      requestId: actor.requestId ?? null,
    });
  }

  async listAuditEvents(
    filter: {
      readonly triageId?: string;
      readonly clusterId?: string;
      readonly limit?: number;
    } = {},
  ): Promise<RadarTriageAuditEvent[]> {
    return this.repository.listAuditEvents(filter);
  }
}
