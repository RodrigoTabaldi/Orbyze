export type ExerciseDifficulty = 'iniciante' | 'intermediario';

export interface ExerciseOption {
  readonly id: string;
  readonly label: string;
}

export interface ExerciseGuideContext {
  readonly guideId: string;
  readonly guideSlug: string;
  readonly guideTitle: string;
  readonly position: number;
  readonly totalExercises: number;
}

export interface PublicExerciseSummary {
  readonly id: string;
  readonly slug: string;
  readonly revisionId: string;
  readonly title: string;
  readonly summary: string | null;
  readonly difficulty: string;
  readonly topicSlug: string | null;
  readonly guide: ExerciseGuideContext | null;
  readonly completed: boolean;
  readonly firstAttemptCorrect: boolean | null;
}

export interface PublicExerciseDetail extends PublicExerciseSummary {
  readonly promptMarkdown: string;
  readonly sourceExcerpt: string | null;
  readonly options: readonly ExerciseOption[];
  readonly nextExerciseSlug: string | null;
  readonly guideProgress: number;
  readonly attemptCount: number;
}

export interface ExerciseNextAction {
  readonly label: string;
  readonly href: string;
  readonly kind: 'next_exercise' | 'back_to_guide' | 'back_to_labs';
}

export interface AttemptResult {
  readonly idempotentReplay: boolean;
  readonly attemptId: string;
  readonly exerciseId: string;
  readonly exerciseSlug: string;
  readonly revisionId: string;
  readonly correct: boolean;
  readonly firstAttempt: boolean;
  readonly attemptOrder: number;
  readonly feedback: string;
  readonly explanation: string;
  readonly hint: string | null;
  readonly progress: number;
  readonly completed: boolean;
  readonly nextAction: ExerciseNextAction;
}

export interface ExerciseStartReceipt {
  readonly actorKind: 'VISITOR' | 'ACCOUNT';
  readonly exerciseId: string;
  readonly exerciseSlug: string;
  readonly revisionId: string;
  readonly startedAt: string;
}

export interface ResolvedLearningActor {
  readonly actorId: string;
  readonly kind: 'VISITOR' | 'ACCOUNT';
  readonly userId: string | null;
}

export function computeGuideProgressPercent(completedCount: number, totalCount: number): number {
  if (totalCount <= 0) {
    return 0;
  }
  const bounded = Math.min(Math.max(0, completedCount), totalCount);
  return Math.round((bounded / totalCount) * 100);
}
