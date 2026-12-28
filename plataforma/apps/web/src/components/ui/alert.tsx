import * as React from 'react';
import { cn } from '@/lib/cn';

export type AlertTone = 'info' | 'warning' | 'error' | 'success';

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: AlertTone;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

const TONE_LABELS: Record<AlertTone, string> = {
  info: 'INFORMAÇÃO',
  warning: 'ATENÇÃO',
  error: 'ERRO',
  success: 'CONCLUÍDO',
};

export function Alert({
  tone = 'info',
  title,
  description,
  action,
  className,
  children,
  ...props
}: AlertProps) {
  const isAssertive = tone === 'error';

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
      className={cn(
        'rounded-2xl border p-5',
        tone === 'error' && 'border-2 border-[#000000] bg-[#F2F2F2] text-[#000000]',
        tone === 'warning' && 'border border-[#000000] bg-[#FFFFFF] text-[#000000]',
        tone === 'success' && 'border border-[#000000] bg-[#FFFFFF] text-[#000000]',
        tone === 'info' && 'border border-[#D9D9D9] bg-[#F2F2F2] text-[#000000]',
        className,
      )}
      {...props}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'font-mono-label inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider',
                tone === 'error' || tone === 'success'
                  ? 'bg-[#000000] text-[#FFFFFF]'
                  : 'border border-[#000000] bg-[#FFFFFF] text-[#000000]',
              )}
            >
              {TONE_LABELS[tone]}
            </span>
          </div>
          <p className="text-base font-bold leading-snug text-[#000000] break-words">{title}</p>
          {description ? (
            <p className="text-sm leading-relaxed text-[#595959] break-words">{description}</p>
          ) : null}
          {children}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}
