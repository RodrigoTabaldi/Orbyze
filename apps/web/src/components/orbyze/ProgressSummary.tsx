import * as React from 'react';
import Link from 'next/link';
import { ProgressBar } from '@/components/ui/progress';
import { cn } from '@/lib/cn';

export interface ProgressSummaryProps {
  trackLabel?: string;
  title: string;
  description?: string;
  completed: number;
  total: number;
  nextPracticeTitle?: string;
  resumeHref: string;
  resumeLabel?: string;
  className?: string;
}

/**
 * Indicador de progresso legível (Manual Visual p. 11):
 * combina barra visual, contagem textual explícita e porcentagem em Source Code Pro
 * para funcionar mesmo sem distinguir tons de cinza.
 */
export function ProgressSummary({
  trackLabel,
  title,
  description,
  completed,
  total,
  nextPracticeTitle,
  resumeHref,
  resumeLabel,
  className,
}: ProgressSummaryProps) {
  const safeTotal = Math.max(0, total);
  const clampedCompleted = Math.max(0, Math.min(completed, safeTotal));
  const percent = safeTotal > 0 ? Math.round((clampedCompleted / safeTotal) * 100) : 0;

  const ctaLabel =
    resumeLabel ??
    (clampedCompleted === 0
      ? 'Começar'
      : clampedCompleted >= safeTotal && safeTotal > 0
        ? 'Revisar'
        : 'Continuar');

  const statusText =
    safeTotal === 1
      ? `${clampedCompleted} de 1 exercício`
      : `${clampedCompleted} de ${safeTotal} exercícios`;

  return (
    <section
      aria-label={`Progresso em ${title}: ${statusText} (${percent}%)`}
      className={cn(
        'flex flex-col justify-between gap-5 rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-6',
        className,
      )}
    >
      <div className="space-y-2">
        {trackLabel ? (
          <p className="font-mono-label text-xs font-medium uppercase tracking-widest text-[#595959]">
            {trackLabel}
          </p>
        ) : null}
        <h3 className="text-2xl font-bold leading-tight text-[#000000] break-words">{title}</h3>
        {description ? (
          <p className="text-sm leading-relaxed text-[#595959] break-words">{description}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <ProgressBar
          value={clampedCompleted}
          max={Math.max(safeTotal, 1)}
          ariaLabel={`Progresso de ${title}`}
        />
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-bold text-[#000000]">{statusText}</span>
          <span className="font-mono-label text-xs font-medium text-[#595959]">{percent}%</span>
        </div>
      </div>

      {nextPracticeTitle ? (
        <div className="border-t border-[#D9D9D9] pt-4">
          <p className="font-mono-label text-[11px] uppercase tracking-wider text-[#595959]">
            PRÓXIMA PRÁTICA
          </p>
          <p className="mt-1 text-base font-bold text-[#000000] break-words">{nextPracticeTitle}</p>
        </div>
      ) : null}

      <Link
        href={resumeHref}
        className="inline-flex min-h-[44px] w-full items-center justify-between rounded-full bg-[#000000] px-5 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424]"
      >
        <span>{ctaLabel}</span>
        <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
