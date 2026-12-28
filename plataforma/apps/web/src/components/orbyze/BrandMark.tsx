import * as React from 'react';
import { cn } from '@/lib/cn';

export interface OrbitalSymbolProps {
  size?: number;
  className?: string;
  decorative?: boolean;
}

/**
 * Símbolo orbital oficial da Orbyze em SVG vetorial preservando o traço original.
 */
export function OrbitalSymbol({ size = 28, className, decorative = false }: OrbitalSymbolProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="109 242.5 416 416"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Orbyze'}
      className={cn('shrink-0', className)}
    >
      {!decorative ? <title>Orbyze</title> : null}
      <path d="M134 495C129 481 127 466 127 451C127 350 215 268 322 268C388 268 445 301 478 351C449 336 360 349 293 382C322 374 348 371 377 370C269 399 161 444 134 495ZM175 569C185 492 486 448 481 368C481 364 480 361 478 358C499 383 507 415 507 443C507 547 418 633 312 633C256 633 206 609 175 569Z" />
    </svg>
  );
}

export interface BrandMarkProps {
  variant?: 'full' | 'symbol';
  contrast?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Assinatura tipográfica Orbyze + símbolo orbital SVG.
 * Segue o Manual de Identidade Visual (preto sobre branco no claro, branco sobre grafite/preto no escuro).
 */
export function BrandMark({
  variant = 'full',
  contrast = 'light',
  size = 'md',
  className,
}: BrandMarkProps) {
  const symbolPx = size === 'sm' ? 24 : size === 'lg' ? 34 : 28;
  const wordmarkClass =
    size === 'sm'
      ? 'text-lg tracking-tight'
      : size === 'lg'
        ? 'text-2xl tracking-tight'
        : 'text-xl tracking-tight';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 leading-none select-none',
        contrast === 'dark' ? 'text-[#FFFFFF]' : 'text-[#000000]',
        className,
      )}
    >
      <OrbitalSymbol size={symbolPx} decorative={variant === 'full'} />
      {variant === 'full' ? (
        <span className={cn('font-bold', wordmarkClass)}>Orbyze</span>
      ) : (
        <span className="sr-only">Orbyze</span>
      )}
    </span>
  );
}

/**
 * Grafismo orbital sutil para capas e superfícies escuras (Manual Visual p. 8 e 10).
 */
export function OrbitalAccentLines({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 420"
      fill="none"
      className={cn('pointer-events-none select-none', className)}
    >
      {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
        <ellipse
          key={idx}
          cx={230}
          cy={210}
          rx={185 - idx * 14}
          ry={150 - idx * 12}
          transform={`rotate(${-24 + idx * 4} 230 210)`}
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity={0.35 - idx * 0.03}
        />
      ))}
    </svg>
  );
}
