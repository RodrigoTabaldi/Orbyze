import type {
  ActorAttemptSnapshot,
  GuideDetail,
  GuideReference,
  GuideSummary,
} from '../domain/guide.entity.js';

export interface GuideReader {
  listPublished(): Promise<GuideSummary[]>;
  findPublishedDetailBySlug(slug: string): Promise<GuideDetail | null>;
  findPublishedBySlug(slug: string): Promise<GuideReference | null>;
}

export interface ResolvedLearningActor {
  readonly actorId: string;
  readonly actorKind: 'account' | 'visitor';
}

export interface LearningProgressReader {
  resolveActor(input: {
    userId: string | null;
    visitorTokenHash: string | null;
  }): Promise<ResolvedLearningActor | null>;
  listAttemptsForExercises(
    actorId: string,
    exerciseContentIds: readonly string[],
  ): Promise<ReadonlyMap<string, readonly ActorAttemptSnapshot[]>>;
}
