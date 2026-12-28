'use client';

import type { GuideProgressItem, MeLearningProgressResponse } from '@orbyze/contracts';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';

function selectResumeGuide(guides: readonly GuideProgressItem[]): GuideProgressItem | null {
  const inProgress = guides.find((g) => g.status === 'IN_PROGRESS');
  if (inProgress) return inProgress;
  const completedWithProgress = guides.find((g) => g.completedCount > 0);
  return completedWithProgress ?? null;
}

export function HomeResumeBanner() {
  const [resumeGuide, setResumeGuide] = useState<GuideProgressItem | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetch('/api/v1/me/progress', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as MeLearningProgressResponse;
      })
      .then((data) => {
        if (!active || !data) return;
        setResumeGuide(selectResumeGuide(data.guides ?? []));
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setLoaded(true);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const targetHref = resumeGuide
    ? (resumeGuide.nextExercise?.href ?? `/academy/${resumeGuide.guideSlug}`)
    : '/academy';

  return (
    <section
      aria-label="Retomada pessoal de estudos"
      className="min-h-[88px] rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-4 sm:p-5"
    >
      {!loaded ? (
        <div className="flex h-full min-h-[48px] items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-3 w-28 rounded bg-[#D9D9D9]" />
            <div className="h-4 w-56 rounded bg-[#D9D9D9]" />
          </div>
        </div>
      ) : resumeGuide ? (
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="inverted">Seu progresso</Badge>
              <span className="font-mono-label text-xs uppercase text-[#595959]">
                {resumeGuide.completedCount} de {resumeGuide.totalCount} concluídos (
                {resumeGuide.percent}%)
              </span>
            </div>
            <p className="mt-1.5 text-base font-bold text-[#000000]">
              Você parou no guia {resumeGuide.guideTitle}
            </p>
          </div>
          <Link
            href={targetHref}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#000000] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1F1F1F]"
          >
            Continuar {resumeGuide.guideTitle}
          </Link>
        </div>
      ) : (
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
              Trilha pessoal
            </p>
            <p className="mt-1 text-sm text-[#595959]">
              Comece um desafio no Labs ou um guia na Academy para acompanhar seu avanço aqui.
            </p>
          </div>
          <Link
            href="/academy"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-[#000000] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#000000] transition-colors hover:bg-[#000000] hover:text-[#FFFFFF]"
          >
            Explorar Academy
          </Link>
        </div>
      )}
    </section>
  );
}
