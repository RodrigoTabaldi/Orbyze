import * as React from 'react';
import type { NavDestinationId } from '@/lib/navigation';
import { cn } from '@/lib/cn';

export interface AreaIconProps {
  area: NavDestinationId;
  className?: string;
}

/**
 * Ícones desenhados em grade de 24 px com traço de 1,7 px e cantos arredondados
 * conforme o Manual de Identidade Visual da Orbyze (p. 9).
 */
export function AreaIcon({ area, className }: AreaIconProps) {
  const shared = {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: '0 0 24 24',
    width: 20,
    height: 20,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    className: cn('shrink-0', className),
  };

  switch (area) {
    case 'inicio':
      return (
        <svg {...shared}>
          <path d="M4 10.5L12 4l8 6.5" />
          <path d="M6.5 9.5V19.5h11V9.5" />
        </svg>
      );
    case 'radar':
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
          <path d="M12 12l6.2-6.2" />
        </svg>
      );
    case 'artigos-cientificos':
      return (
        <svg {...shared}>
          <path d="M6 3.5h8l4 4V20H6z" />
          <path d="M14 3.5v4h4M9 12h6M9 15.5h6" />
        </svg>
      );
    case 'atlas':
      return (
        <svg {...shared}>
          <path d="M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2v-13z" />
          <path d="M9 4.5v13" />
          <path d="M15 6.5v13" />
        </svg>
      );
    case 'academy':
      return (
        <svg {...shared}>
          <path d="M2.5 9.5L12 5l9.5 4.5L12 14 2.5 9.5z" />
          <path d="M6.5 11.5v4.5c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.5" />
          <path d="M21 10v5.5" />
        </svg>
      );
    case 'labs':
      return (
        <svg {...shared}>
          <path d="M9 3.5h6" />
          <path d="M10 3.5v5.2L4.8 18.2A1.8 1.8 0 0 0 6.4 20.5h11.2a1.8 1.8 0 0 0 1.6-2.3L14 8.7V3.5" />
          <path d="M7.5 15h9" />
        </svg>
      );
    case 'tools':
      return (
        <svg {...shared}>
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
        </svg>
      );
    case 'hub':
      return (
        <svg {...shared}>
          <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17H10l-4.5 3v-3H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z" />
          <path d="M8.5 10h7" />
          <path d="M8.5 13h4.5" />
        </svg>
      );
    case 'insights':
      return (
        <svg {...shared}>
          <path d="M4 19.5h16" />
          <path d="M7.5 16.5v-4.5" />
          <path d="M12 16.5V7" />
          <path d="M16.5 16.5v-7" />
        </svg>
      );
    case 'meu-espaco':
      return (
        <svg {...shared}>
          <path d="M6.5 4.5h11a1 1 0 0 1 1 1v14.5l-6.5-4-6.5 4V5.5a1 1 0 0 1 1-1z" />
        </svg>
      );
  }
}
