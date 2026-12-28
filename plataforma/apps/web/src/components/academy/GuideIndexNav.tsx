import Link from 'next/link';
import type { GuideDetailResponse } from '@orbyze/contracts';
import { cn } from '@/lib/cn';

type GuideDetailData = GuideDetailResponse;

export interface GuideIndexNavProps {
  guide: GuideDetailData;
  activeLessonPosition?: number | null;
  completedExerciseIds?: ReadonlySet<string>;
}

const LESSON_KIND_LABELS: Record<string, string> = {
  EXPLANATION: 'Objetivo',
  WORKED_EXAMPLE: 'Exemplo anotado',
  CHECKLIST: 'Regra de conferência',
  CONCEPT_LINK: 'Prática guiada',
};

export function GuideIndexNav({
  guide,
  activeLessonPosition = null,
  completedExerciseIds = new Set(),
}: GuideIndexNavProps) {
  return (
    <nav
      aria-label={`Índice navegável do guia ${guide.title}`}
      className="rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-5"
    >
      <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
        ÍNDICE DO GUIA
      </p>
      <ol className="mt-4 space-y-2">
        {guide.lessons.map((lesson) => {
          const isActive = activeLessonPosition === lesson.position;
          const href = `/academy/${guide.slug}/aulas/${lesson.position}`;
          return (
            <li key={lesson.id}>
              <Link
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex min-h-[44px] items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors',
                  isActive
                    ? 'border-[#000000] bg-[#000000] text-[#FFFFFF]'
                    : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#000000] hover:border-[#000000]',
                )}
              >
                <span
                  className={cn(
                    'font-mono-label mt-0.5 shrink-0 text-xs font-bold',
                    isActive ? 'text-[#FFFFFF]' : 'text-[#595959]',
                  )}
                >
                  0{lesson.position}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'block font-mono-label text-[11px] uppercase tracking-wider',
                      isActive ? 'text-[#F2F2F2]/80' : 'text-[#595959]',
                    )}
                  >
                    {LESSON_KIND_LABELS[lesson.kind] ?? 'Aula'}
                  </span>
                  <span className="mt-0.5 block font-bold leading-snug">{lesson.title}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 border-t border-[#D9D9D9] pt-4">
        <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
          EXERCÍCIOS NO LABS ({guide.exercises.length})
        </p>
        <ol className="mt-3 space-y-2">
          {guide.exercises.map((exercise) => {
            const isDone = completedExerciseIds.has(exercise.id);
            return (
              <li key={exercise.id}>
                <Link
                  href={`/labs/${exercise.slug}`}
                  className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] px-3.5 py-2 text-sm font-bold text-[#000000] transition-colors hover:border-[#000000] hover:bg-[#FFFFFF]"
                >
                  <span className="min-w-0 truncate">
                    Caso {exercise.position}: {exercise.title}
                  </span>
                  <span className="font-mono-label shrink-0 text-xs text-[#595959]">
                    {isDone ? 'Concluído ✓' : 'Praticar →'}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
