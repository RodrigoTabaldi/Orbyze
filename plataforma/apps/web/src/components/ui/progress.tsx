import * as React from 'react';
import { cn } from '@/lib/cn';

export interface ProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max: number;
  ariaLabel: string;
}

export function ProgressBar({ value, max, ariaLabel, className, ...props }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const clampedValue = Math.max(0, Math.min(value, safeMax));
  const percent = Math.round((clampedValue / safeMax) * 100);

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clampedValue}
      aria-valuetext={`${clampedValue} de ${safeMax} (${percent}%)`}
      className={cn(
        'h-2.5 w-full overflow-hidden rounded-full border border-[#000000]/20 bg-[#F2F2F2]',
        className,
      )}
      {...props}
    >
      <div
        className="h-full rounded-full bg-[#000000] transition-[width] duration-[var(--orbyze-motion-base)] ease-[var(--orbyze-ease)]"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
