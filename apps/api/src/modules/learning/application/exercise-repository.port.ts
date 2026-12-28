import type {
  AttemptResult,
  ExerciseStartReceipt,
  PublicExerciseDetail,
  PublicExerciseSummary,
  ResolvedLearningActor,
} from '../domain/exercise.entity.js';

export const EXERCISE_REPOSITORY_TOKEN = Symbol('EXERCISE_REPOSITORY_TOKEN');
export const LEARNING_ACTOR_RESOLVER_TOKEN = Symbol('LEARNING_ACTOR_RESOLVER_TOKEN');

export interface SubmitAttemptCommandInput {
  readonly actor: ResolvedLearningActor;
  readonly idOrSlug: string;
  readonly revisionId: string;
  readonly optionId: string;
  readonly idempotencyKey: string;
  readonly requestHash: string;
}

export interface ExerciseRepository {
  listPublishedExercises(actorId: string | null): Promise<readonly PublicExerciseSummary[]>;
  findPublishedExerciseByIdOrSlug(
    idOrSlug: string,
    actorId: string | null,
  ): Promise<PublicExerciseDetail | null>;
  recordExerciseStart(
    actor: ResolvedLearningActor,
    idOrSlug: string,
  ): Promise<ExerciseStartReceipt>;
  submitAttempt(input: SubmitAttemptCommandInput): Promise<AttemptResult>;
}
