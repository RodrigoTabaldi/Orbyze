import * as React from 'react';
import { cn } from '@/lib/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  surface?: 'white' | 'mist' | 'dark';
}

export function Card({ className, surface = 'white', ...props }: CardProps) {
  return (
    <div
      data-contrast={surface === 'dark' ? 'dark' : 'light'}
      className={cn(
        'rounded-2xl border p-6',
        surface === 'white' && 'border-[#D9D9D9] bg-[#FFFFFF] text-[#000000]',
        surface === 'mist' && 'border-[#D9D9D9] bg-[#F2F2F2] text-[#000000]',
        surface === 'dark' && 'orbyze-surface-dark border-[#000000] bg-[#000000] text-[#FFFFFF]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-2', className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn('text-xl font-bold leading-snug tracking-tight break-words', className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-sm leading-relaxed text-[#595959]', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mt-4', className)} {...props} />;
}
