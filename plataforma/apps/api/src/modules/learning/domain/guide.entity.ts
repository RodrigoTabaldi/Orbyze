export interface GuideReference {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
}

export interface GuideConceptLink {
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
}

export interface GuideRelatedLink {
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
}

export interface GuideWorkedExample {
  readonly scenario: string;
  readonly sourceText: string;
  readonly aiDraft: string;
  readonly verifiedOutput: string;
  readonly whyItWorks: string;
}

export type GuideLessonKind = 'CONCEPT_LINK' | 'WORKED_EXAMPLE' | 'EXPLANATION' | 'CHECKLIST';

export interface GuideLesson {
  readonly id: string;
  readonly position: number;
  readonly kind: GuideLessonKind;
  readonly title: string;
  readonly bodyMarkdown: string;
  readonly workedExample: GuideWorkedExample | null;
  readonly destinationExerciseSlug: string | null;
}

export interface GuideExerciseOption {
  readonly id: string;
  readonly label: string;
}

/**
 * Referência pública de exercício preparada para o Orbyze Labs.
 * NUNCA inclui gabarito privado (correctOptionId ou explanationMarkdown).
 */
export interface GuideExercisePublicRef {
  readonly id: string;
  readonly revisionId: string;
  readonly slug: string;
  readonly position: number;
  readonly title: string;
  readonly summary: string | null;
  readonly promptMarkdown: string;
  readonly sourceExcerpt: string | null;
  readonly options: readonly GuideExerciseOption[];
  readonly hintText: string | null;
  readonly difficulty: string;
}

export interface GuideSummary {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string | null;
  readonly topic: string | null;
  readonly objective: string;
  readonly audience: string;
  readonly prerequisite: string;
  readonly level: string;
  readonly deliverable: string;
  readonly estimatedMinutes: number;
  readonly revisionId: string;
  readonly revisionNumber: number;
  readonly publishedAt: string;
  readonly reviewedAt: string | null;
  readonly lessonCount: number;
  readonly exerciseCount: number;
  readonly concepts: readonly GuideConceptLink[];
  readonly relatedGuide: GuideRelatedLink | null;
}

export interface GuideDetail extends GuideSummary {
  readonly lessons: readonly GuideLesson[];
  readonly exercises: readonly GuideExercisePublicRef[];
}

export interface CompletedExerciseExplanation {
  readonly exerciseId: string;
  readonly exerciseSlug: string;
  readonly exerciseTitle: string;
  readonly position: number;
  readonly explanationMarkdown: string;
  readonly isCorrect: boolean;
}

export interface GuideProgressItem {
  readonly guideId: string;
  readonly guideSlug: string;
  readonly guideTitle: string;
  readonly completedCount: number;
  readonly totalCount: number;
  readonly percent: number;
  readonly status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  readonly ctaLabel: 'Começar' | 'Continuar' | 'Revisar';
  readonly nextExercise: {
    readonly id: string;
    readonly slug: string;
    readonly title: string;
    readonly position: number;
    readonly href: string;
  } | null;
  readonly relatedGuide: GuideRelatedLink | null;
  /**
   * Explicações só são liberadas quando o ator já concluiu o exercício (ou todos os exercícios do guia).
   * Antes de qualquer tentativa, permanece sempre vazio.
   */
  readonly completedExplanations: readonly CompletedExerciseExplanation[];
}

export interface MeLearningProgress {
  readonly actorKind: 'account' | 'visitor' | 'anonymous';
  readonly guides: readonly GuideProgressItem[];
}

export interface ActorAttemptSnapshot {
  readonly exerciseContentId: string;
  readonly isCorrect: boolean;
  readonly feedbackSnapshot: string;
  readonly createdAt: string;
}

/**
 * Calcula o progresso de um guia derivando exclusivamente dos exercícios distintos concluídos
 * pela identidade estável da questão (`exerciseContentId`), preservando conclusões mesmo após
 * revisão editorial. A próxima atividade aponta para o primeiro exercício obrigatório incompleto.
 */
export function computeGuideProgress(params: {
  guide: GuideDetail;
  attemptsByExerciseId: ReadonlyMap<string, readonly ActorAttemptSnapshot[]>;
}): GuideProgressItem {
  const orderedExercises = [...params.guide.exercises].sort((a, b) => a.position - b.position);
  const totalCount = orderedExercises.length;

  let completedCount = 0;
  let firstIncomplete: GuideExercisePublicRef | null = null;
  const completedExplanations: CompletedExerciseExplanation[] = [];

  for (const exercise of orderedExercises) {
    const attempts = params.attemptsByExerciseId.get(exercise.id);
    if (attempts && attempts.length > 0) {
      completedCount += 1;
      const latest = attempts[attempts.length - 1]!;
      completedExplanations.push({
        exerciseId: exercise.id,
        exerciseSlug: exercise.slug,
        exerciseTitle: exercise.title,
        position: exercise.position,
        explanationMarkdown: latest.feedbackSnapshot,
        isCorrect: attempts.some((a) => a.isCorrect),
      });
    } else if (!firstIncomplete) {
      firstIncomplete = exercise;
    }
  }

  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const status: GuideProgressItem['status'] =
    completedCount === 0
      ? 'NOT_STARTED'
      : completedCount >= totalCount && totalCount > 0
        ? 'COMPLETED'
        : 'IN_PROGRESS';

  const ctaLabel: GuideProgressItem['ctaLabel'] =
    completedCount === 0
      ? 'Começar'
      : completedCount >= totalCount && totalCount > 0
        ? 'Revisar'
        : 'Continuar';

  return {
    guideId: params.guide.id,
    guideSlug: params.guide.slug,
    guideTitle: params.guide.title,
    completedCount,
    totalCount,
    percent,
    status,
    ctaLabel,
    nextExercise: firstIncomplete
      ? {
          id: firstIncomplete.id,
          slug: firstIncomplete.slug,
          title: firstIncomplete.title,
          position: firstIncomplete.position,
          href: `/labs/${firstIncomplete.slug}`,
        }
      : null,
    relatedGuide: params.guide.relatedGuide,
    completedExplanations:
      completedCount >= totalCount && totalCount > 0 ? completedExplanations : [],
  };
}
