import * as React from 'react';
import Link from 'next/link';
import type { PublishedArticleItem } from '@orbyze/contracts';
import { ARTICLE_TYPE_LABELS } from '@/lib/radar-helpers';
import { cn } from '@/lib/cn';

export interface ArticleCardProps {
  article: PublishedArticleItem;
  /** Destino do link. Deve ser um único elemento <a> nativo sem botões aninhados. */
  href: string;
  compact?: boolean;
  className?: string;
}

export function formatUtcDatePtBr(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * Cartão de leitura editorial da Orbyze.
 * Regra de acessibilidade: um único link nativo cobrindo o cartão, sem botões aninhados.
 */
export function ArticleCard({ article, href, compact = false, className }: ArticleCardProps) {
  const formattedDate = formatUtcDatePtBr(article.publishedAt);
  const typeLabel = ARTICLE_TYPE_LABELS[article.type];

  return (
    <article className={cn('min-w-0', className)}>
      <Link
        href={href}
        className={cn(
          'group flex min-h-[44px] w-full flex-col justify-between gap-2 transition-colors',
          compact
            ? 'border-b border-[#D9D9D9] py-4 hover:bg-[#F2F2F2]/60'
            : 'rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-6 hover:border-[#000000] hover:bg-[#F2F2F2]/40',
        )}
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-mono-label rounded bg-[#F2F2F2] px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[#000000]">
            {typeLabel}
          </span>
          <span className="font-mono-label text-xs font-medium uppercase tracking-wider text-[#595959]">
            {article.topic ?? 'geral'}
          </span>
          <span aria-hidden="true" className="text-[#D9D9D9]">
            /
          </span>
          <time dateTime={article.publishedAt} className="font-mono-label text-xs text-[#595959]">
            {formattedDate}
          </time>
          {article.readingMinutes !== null ? (
            <>
              <span aria-hidden="true" className="text-[#D9D9D9]">
                /
              </span>
              <span className="font-mono-label text-xs text-[#595959]">
                {article.readingMinutes} MIN
              </span>
            </>
          ) : null}
        </div>

        <div className="flex items-start justify-between gap-3">
          <h3
            className={cn(
              'min-w-0 flex-1 font-bold leading-snug text-[#000000] break-words group-hover:underline group-hover:underline-offset-4',
              compact ? 'text-base sm:text-lg' : 'text-xl',
            )}
          >
            {article.title}
          </h3>
          <span
            aria-hidden="true"
            className="mt-0.5 shrink-0 font-mono-label text-base text-[#000000] transition-transform duration-[var(--orbyze-motion-fast)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          >
            ↗
          </span>
        </div>

        {!compact && article.summary ? (
          <p className="max-w-[70ch] text-sm leading-relaxed text-[#595959] break-words">
            {article.summary}
          </p>
        ) : null}

        {!compact && article.reviewedAt ? (
          <p className="font-mono-label text-[11px] text-[#595959]">
            Revisado em {formatUtcDatePtBr(article.reviewedAt)} (UTC)
          </p>
        ) : null}
      </Link>
    </article>
  );
}
