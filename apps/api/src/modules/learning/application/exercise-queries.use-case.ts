import type {
  ExerciseStartReceipt,
  PublicExerciseDetail,
  PublicExerciseSummary,
  ResolvedLearningActor,
} from '../domain/exercise.entity.js';
import type { ExerciseRepository } from './exercise-repository.port.js';

export class ListPublishedExercises {
  constructor(private readonly repository: ExerciseRepository) {}

  execute(actorId: string | null): Promise<readonly PublicExerciseSummary[]> {
    return this.repository.listPublishedExercises(actorId);
  }
}

export class GetPublishedExercise {
  constructor(private readonly repository: ExerciseRepository) {}

  execute(idOrSlug: string, actorId: string | null): Promise<PublicExerciseDetail | null> {
    return this.repository.findPublishedExerciseByIdOrSlug(idOrSlug.trim(), actorId);
  }
}

export class StartExercise {
  constructor(private readonly repository: ExerciseRepository) {}

  execute(actor: ResolvedLearningActor, idOrSlug: string): Promise<ExerciseStartReceipt> {
    return this.repository.recordExerciseStart(actor, idOrSlug.trim());
  }
}
