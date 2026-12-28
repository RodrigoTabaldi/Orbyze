import type {
  ExerciseRepository,
  SubmitAttemptCommandInput,
} from '../application/exercise-repository.port.js';
import type {
  AttemptResult,
  ExerciseStartReceipt,
  PublicExerciseDetail,
  PublicExerciseSummary,
  ResolvedLearningActor,
} from '../domain/exercise.entity.js';

export class InMemoryExerciseRepository implements ExerciseRepository {
  async listPublishedExercises(): Promise<readonly PublicExerciseSummary[]> {
    return [];
  }

  async findPublishedExerciseByIdOrSlug(): Promise<PublicExerciseDetail | null> {
    return null;
  }

  async recordExerciseStart(
    actor: ResolvedLearningActor,
    idOrSlug: string,
  ): Promise<ExerciseStartReceipt> {
    return {
      actorKind: actor.kind,
      exerciseId: idOrSlug,
      exerciseSlug: idOrSlug,
      revisionId: 'rev_openapi',
      startedAt: '2026-01-12T12:00:00.000Z',
    };
  }

  async submitAttempt(input: SubmitAttemptCommandInput): Promise<AttemptResult> {
    return {
      idempotentReplay: false,
      attemptId: 'att_openapi',
      exerciseId: input.idOrSlug,
      exerciseSlug: input.idOrSlug,
      revisionId: input.revisionId,
      correct: false,
      firstAttempt: true,
      attemptOrder: 1,
      feedback: 'Exemplo OpenAPI.',
      explanation: 'Exemplo OpenAPI.',
      hint: null,
      progress: 50,
      completed: true,
      nextAction: {
        label: 'Próximo exercício',
        href: '/labs',
        kind: 'back_to_labs',
      },
    };
  }
}
