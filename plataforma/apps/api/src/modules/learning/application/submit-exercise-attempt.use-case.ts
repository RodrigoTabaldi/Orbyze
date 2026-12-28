import crypto from 'node:crypto';
import { ApiDomainError } from '../../../common/api-error.js';
import type { AttemptResult, ResolvedLearningActor } from '../domain/exercise.entity.js';
import type { ExerciseRepository } from './exercise-repository.port.js';

const IDEMPOTENCY_KEY_PATTERN = /^[a-zA-Z0-9._-]{8,128}$/;

export function computeAttemptRequestHash(params: {
  exerciseKey: string;
  revisionId: string;
  optionId: string;
}): string {
  return crypto
    .createHash('sha256')
    .update(`${params.exerciseKey}\n${params.revisionId}\n${params.optionId}`)
    .digest('hex');
}

export class SubmitExerciseAttempt {
  constructor(private readonly repository: ExerciseRepository) {}

  async execute(params: {
    actor: ResolvedLearningActor;
    idOrSlug: string;
    revisionId: unknown;
    optionId: unknown;
    idempotencyKey: unknown;
  }): Promise<AttemptResult> {
    const idempotencyKey =
      typeof params.idempotencyKey === 'string' ? params.idempotencyKey.trim() : '';
    if (!IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) {
      throw new ApiDomainError({
        code: 'INVALID_IDEMPOTENCY_KEY',
        message: 'Cabeçalho Idempotency-Key obrigatório (8 a 128 caracteres seguros).',
        statusCode: 400,
        details: [
          {
            field: 'Idempotency-Key',
            message: 'Informe uma chave única por ação intencional (ex.: UUID v4).',
          },
        ],
      });
    }

    const revisionId = typeof params.revisionId === 'string' ? params.revisionId.trim() : '';
    const optionId = typeof params.optionId === 'string' ? params.optionId.trim() : '';
    const fieldErrors: Array<{ field: string; message: string }> = [];

    if (!revisionId || revisionId.length > 128) {
      fieldErrors.push({ field: 'revisionId', message: 'Informe a revisão exibida do exercício.' });
    }
    if (!optionId || optionId.length > 128) {
      fieldErrors.push({ field: 'optionId', message: 'Selecione uma alternativa válida.' });
    }
    if (fieldErrors.length > 0) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Dados inválidos ao enviar tentativa.',
        statusCode: 400,
        details: fieldErrors,
      });
    }

    const requestHash = computeAttemptRequestHash({
      exerciseKey: params.idOrSlug.trim(),
      revisionId,
      optionId,
    });

    return this.repository.submitAttempt({
      actor: params.actor,
      idOrSlug: params.idOrSlug.trim(),
      revisionId,
      optionId,
      idempotencyKey,
      requestHash,
    });
  }
}
