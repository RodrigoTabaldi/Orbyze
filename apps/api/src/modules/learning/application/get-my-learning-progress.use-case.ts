import {
  computeGuideProgress,
  type ActorAttemptSnapshot,
  type GuideDetail,
  type MeLearningProgress,
} from '../domain/guide.entity.js';
import type {
  GuideReader,
  LearningProgressReader,
  ResolvedLearningActor,
} from './guide-reader.port.js';

export class GetMyLearningProgress {
  constructor(
    private readonly guideReader: GuideReader,
    private readonly progressReader: LearningProgressReader,
  ) {}

  async execute(input: {
    actor?: ResolvedLearningActor | null;
    userId?: string | null;
    visitorTokenHash?: string | null;
  }): Promise<MeLearningProgress> {
    const guides = await this.guideReader.listPublished();
    const details = (
      await Promise.all(guides.map((g) => this.guideReader.findPublishedDetailBySlug(g.slug)))
    ).filter((d): d is GuideDetail => d !== null);

    let actor: ResolvedLearningActor | null = input.actor ?? null;
    if (!actor && (input.userId || input.visitorTokenHash)) {
      actor = await this.progressReader.resolveActor({
        userId: input.userId ?? null,
        visitorTokenHash: input.visitorTokenHash ?? null,
      });
    }

    if (!actor) {
      const emptyMap = new Map<string, readonly ActorAttemptSnapshot[]>();
      return {
        actorKind: 'anonymous',
        guides: details.map((guide) =>
          computeGuideProgress({ guide, attemptsByExerciseId: emptyMap }),
        ),
      };
    }

    const allExerciseIds = details.flatMap((g) => g.exercises.map((e) => e.id));
    const attemptsByExerciseId =
      allExerciseIds.length > 0
        ? await this.progressReader.listAttemptsForExercises(actor.actorId, allExerciseIds)
        : new Map<string, readonly ActorAttemptSnapshot[]>();

    return {
      actorKind: actor.actorKind,
      guides: details.map((guide) =>
        computeGuideProgress({
          guide,
          attemptsByExerciseId,
        }),
      ),
    };
  }
}
