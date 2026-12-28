import { ApiDomainError } from '../../../common/api-error.js';
import {
  TUTOR_MAX_CONTEXT_CHUNKS,
  TUTOR_MAX_QUESTION_CHARS,
  selectLocalTutorHint,
  selectTopContextChunks,
  validateTutorCitations,
  type TutorBudgetGuard,
  type TutorHintResult,
  type TutorSourceLink,
  type TutorTelemetrySnapshot,
  type TutorTelemetryTracker,
} from '../domain/tutor.entity.js';
import type { TutorAiClient, TutorRepository } from './tutor.port.js';

export interface RequestTutorHintConfig {
  readonly providerEnabled: boolean;
  readonly dailyBudgetCents: number;
  readonly callCostCents: number;
  readonly timeoutMs: number;
}

export class RequestTutorHint {
  constructor(
    private readonly repository: TutorRepository,
    private readonly aiClient: TutorAiClient,
    private readonly budgetGuard: TutorBudgetGuard,
    private readonly telemetry: TutorTelemetryTracker,
    private readonly config: RequestTutorHintConfig,
  ) {}

  getTelemetry(): TutorTelemetrySnapshot {
    return this.telemetry.snapshot({
      providerEnabled: this.config.providerEnabled,
      dailyBudgetCents: this.config.dailyBudgetCents,
      remainingBudgetCents: this.budgetGuard.getRemainingCents(),
    });
  }

  async execute(input: {
    lessonId?: unknown;
    exerciseId?: unknown;
    level?: unknown;
    question?: unknown;
  }): Promise<TutorHintResult> {
    const startedAt = Date.now();

    const lessonId = typeof input.lessonId === 'string' ? input.lessonId.trim() : undefined;
    const exerciseId = typeof input.exerciseId === 'string' ? input.exerciseId.trim() : undefined;
    const question = typeof input.question === 'string' ? input.question.trim() : '';

    if (question.length > TUTOR_MAX_QUESTION_CHARS) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: `A pergunta ao tutor deve ter no máximo ${TUTOR_MAX_QUESTION_CHARS} caracteres.`,
        statusCode: 400,
        details: [
          { field: 'question', message: `Máximo de ${TUTOR_MAX_QUESTION_CHARS} caracteres.` },
        ],
      });
    }

    if (!lessonId && !exerciseId) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe lessonId ou exerciseId para consultar o tutor.',
        statusCode: 400,
        details: [{ field: 'lessonId', message: 'Informe ao menos lessonId ou exerciseId.' }],
      });
    }

    const level: 1 | 2 = input.level === 2 ? 2 : 1;

    const context = await this.repository.findPublishedContext({ lessonId, exerciseId });
    if (!context) {
      const latencyMs = Date.now() - startedAt;
      this.telemetry.record({
        mode: 'local',
        reason: 'insufficient_evidence',
        latencyMs,
        costCents: 0,
      });
      return {
        mode: 'local',
        reason: 'insufficient_evidence',
        hint: 'Não encontrei material publicado correspondente a esta aula ou exercício.',
        sources: [],
        level,
        latencyMs,
      };
    }

    const localBaseline = selectLocalTutorHint({ context, level, question });

    // Se o modo local já detectou ausência de evidência ou se provedor/orçamento está desligado, retorna modo local.
    if (
      localBaseline.reason === 'insufficient_evidence' ||
      !this.config.providerEnabled ||
      this.config.dailyBudgetCents <= 0
    ) {
      const latencyMs = Date.now() - startedAt;
      this.telemetry.record({
        mode: 'local',
        reason: localBaseline.reason,
        latencyMs,
        costCents: 0,
      });
      return { ...localBaseline, latencyMs };
    }

    // Reserva atômica de orçamento ANTES de chamar o serviço externo (T3)
    const reserved = this.budgetGuard.tryReserve(this.config.callCostCents);
    if (!reserved) {
      const latencyMs = Date.now() - startedAt;
      this.telemetry.record({
        mode: 'local',
        reason: 'budget_exhausted',
        latencyMs,
        costCents: 0,
      });
      return { ...localBaseline, latencyMs };
    }

    const topChunks = selectTopContextChunks({
      chunks: context.chunks,
      queryText: `${question} ${context.exercise?.promptMarkdown ?? ''}`,
      limit: TUTOR_MAX_CONTEXT_CHUNKS,
    });

    try {
      const aiResponse = await this.aiClient.requestGroundedHint({
        question,
        exercisePrompt: context.exercise?.promptMarkdown ?? context.lessonTitle,
        level,
        chunks: topChunks,
        timeoutMs: this.config.timeoutMs,
      });

      if (aiResponse.status !== 'grounded' || !aiResponse.hint) {
        const latencyMs = Date.now() - startedAt;
        this.telemetry.record({
          mode: 'local',
          reason: aiResponse.reason ?? 'provider_error',
          latencyMs,
          costCents: aiResponse.estimatedCostCents,
        });
        return { ...localBaseline, latencyMs };
      }

      // 1. Confere se as citações pertencem ao conjunto enviado e se o trecho confere (T2)
      const citationCheck = validateTutorCitations(topChunks, aiResponse.citations);
      if (!citationCheck.valid) {
        const latencyMs = Date.now() - startedAt;
        this.telemetry.record({
          mode: 'local',
          reason: 'invalid_citation',
          latencyMs,
          costCents: aiResponse.estimatedCostCents,
        });
        return { ...localBaseline, latencyMs };
      }

      // 2. Reconfirma se a fonte continua pública após a resposta do modelo (T2 arquivamento concorrente)
      const stillPublished = await this.repository.isRevisionStillPublished(
        context.guideContentId,
        context.revisionId,
      );
      if (!stillPublished) {
        const latencyMs = Date.now() - startedAt;
        this.telemetry.record({
          mode: 'local',
          reason: 'insufficient_evidence',
          latencyMs,
          costCents: aiResponse.estimatedCostCents,
        });
        return {
          mode: 'local',
          reason: 'insufficient_evidence',
          hint: 'Esta aula foi retirada de publicação durante a consulta. Nenhuma fonte pública pôde ser vinculada.',
          sources: [],
          level,
          latencyMs,
        };
      }

      const verifiedSources: TutorSourceLink[] = citationCheck.matchedChunks.map((chunk, idx) => ({
        lessonId: chunk.lessonId,
        revision: chunk.revisionId,
        anchor: chunk.anchor,
        url: chunk.url,
        excerpt: aiResponse.citations[idx]?.quotedText ?? chunk.text.slice(0, 200),
      }));

      const latencyMs = Date.now() - startedAt;
      this.telemetry.record({
        mode: 'grounded',
        reason: null,
        latencyMs,
        costCents: aiResponse.estimatedCostCents,
      });

      return {
        mode: 'grounded',
        reason: null,
        hint: aiResponse.hint,
        sources: verifiedSources,
        level,
        latencyMs,
      };
    } catch {
      const latencyMs = Date.now() - startedAt;
      this.telemetry.record({
        mode: 'local',
        reason: 'provider_error',
        latencyMs,
        costCents: 0,
      });
      return { ...localBaseline, latencyMs };
    }
  }
}
