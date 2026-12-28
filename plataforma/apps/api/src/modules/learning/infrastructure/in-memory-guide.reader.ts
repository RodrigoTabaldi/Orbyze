import type {
  ActorAttemptSnapshot,
  GuideDetail,
  GuideReference,
  GuideSummary,
} from '../domain/guide.entity.js';
import type {
  GuideReader,
  LearningProgressReader,
  ResolvedLearningActor,
} from '../application/guide-reader.port.js';

export const GUIDE_READER_TOKEN = Symbol('GUIDE_READER_TOKEN');
export const LEARNING_PROGRESS_READER_TOKEN = Symbol('LEARNING_PROGRESS_READER_TOKEN');

export class InMemoryGuideReader implements GuideReader {
  private readonly guides: GuideDetail[];

  constructor(guides: GuideDetail[] = []) {
    this.guides = guides;
  }

  async listPublished(): Promise<GuideSummary[]> {
    return this.guides.map(({ lessons: _lessons, exercises: _exercises, ...summary }) => summary);
  }

  async findPublishedDetailBySlug(slug: string): Promise<GuideDetail | null> {
    return this.guides.find((g) => g.slug === slug) ?? null;
  }

  async findPublishedBySlug(slug: string): Promise<GuideReference | null> {
    const found = this.guides.find((g) => g.slug === slug);
    if (!found) {
      return null;
    }
    return {
      id: found.id,
      slug: found.slug,
      title: found.title,
    };
  }
}

export class InMemoryLearningProgressReader implements LearningProgressReader {
  private readonly actorsByUserId = new Map<string, ResolvedLearningActor>();
  private readonly actorsByVisitorHash = new Map<string, ResolvedLearningActor>();
  private readonly attempts = new Map<string, Map<string, ActorAttemptSnapshot[]>>();

  seedActor(params: {
    actorId: string;
    actorKind: 'account' | 'visitor';
    userId?: string;
    visitorTokenHash?: string;
  }): void {
    const actor: ResolvedLearningActor = {
      actorId: params.actorId,
      actorKind: params.actorKind,
    };
    if (params.userId) {
      this.actorsByUserId.set(params.userId, actor);
    }
    if (params.visitorTokenHash) {
      this.actorsByVisitorHash.set(params.visitorTokenHash, actor);
    }
  }

  seedAttempt(actorId: string, attempt: ActorAttemptSnapshot): void {
    let byExercise = this.attempts.get(actorId);
    if (!byExercise) {
      byExercise = new Map();
      this.attempts.set(actorId, byExercise);
    }
    const list = byExercise.get(attempt.exerciseContentId) ?? [];
    list.push(attempt);
    byExercise.set(attempt.exerciseContentId, list);
  }

  async resolveActor(input: {
    userId: string | null;
    visitorTokenHash: string | null;
  }): Promise<ResolvedLearningActor | null> {
    if (input.userId) {
      const found = this.actorsByUserId.get(input.userId);
      if (found) {
        return found;
      }
    }
    if (input.visitorTokenHash) {
      const found = this.actorsByVisitorHash.get(input.visitorTokenHash);
      if (found) {
        return found;
      }
    }
    return null;
  }

  async listAttemptsForExercises(
    actorId: string,
    exerciseContentIds: readonly string[],
  ): Promise<ReadonlyMap<string, readonly ActorAttemptSnapshot[]>> {
    const byExercise = this.attempts.get(actorId);
    const result = new Map<string, readonly ActorAttemptSnapshot[]>();
    if (!byExercise) {
      return result;
    }
    for (const id of exerciseContentIds) {
      const list = byExercise.get(id);
      if (list && list.length > 0) {
        result.set(id, [...list]);
      }
    }
    return result;
  }
}
