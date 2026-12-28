'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { groupDestinations, isActivePath, type NavDestination } from '@/lib/navigation';
import { cn } from '@/lib/cn';
import { AreaIcon } from './AreaIcon';
import { BrandMark } from './BrandMark';

export interface SectionNavDesktopProps {
  destinations: readonly NavDestination[];
  /** Quantidade máxima de destinos inline antes de agrupar o excedente em "Explorar" */
  maxInline?: number;
  currentPathOverride?: string;
}

/**
 * Navegação desktop: exibe destinos ativos em linha sem quebrar para duas linhas,
 * agrupando o excedente no menu "Explorar" quando necessário.
 */
export function SectionNavDesktop({
  destinations,
  maxInline = 5,
  currentPathOverride,
}: SectionNavDesktopProps) {
  const pathname = usePathname() || '/';
  const activePath = currentPathOverride ?? pathname;
  const [exploreOpen, setExploreOpen] = React.useState(false);
  const exploreContainerRef = React.useRef<HTMLDivElement | null>(null);
  const exploreTriggerRef = React.useRef<HTMLButtonElement | null>(null);

  const mainOrder = ['inicio', 'radar', 'hub', 'academy', 'atlas', 'artigos-cientificos'];
  const ordered = [...destinations].sort((a, b) => {
    const aIndex = mainOrder.indexOf(a.id);
    const bIndex = mainOrder.indexOf(b.id);
    return (aIndex < 0 ? 99 : aIndex) - (bIndex < 0 ? 99 : bIndex);
  });
  const inlineItems = ordered.slice(0, maxInline);
  const overflowItems = ordered.slice(maxInline);

  React.useEffect(() => {
    if (!exploreOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExploreOpen(false);
        exploreTriggerRef.current?.focus();
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (
        exploreContainerRef.current &&
        !exploreContainerRef.current.contains(event.target as Node)
      ) {
        setExploreOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [exploreOpen]);

  return (
    <nav aria-label="Navegação principal" className="hidden items-center gap-1 min-[1400px]:flex">
      <ul className="flex flex-nowrap items-center gap-1">
        {inlineItems.map((dest) => {
          const active = isActivePath(activePath, dest.href);
          return (
            <li key={dest.id} className="shrink-0">
              {dest.publicEnabled ? (
                <Link
                  href={dest.href}
                  aria-current={active ? 'page' : undefined}
                  title={dest.description}
                  className={cn(
                    'inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-bold transition-colors xl:gap-2 xl:px-3.5',
                    active ? 'bg-[#000000] text-[#FFFFFF]' : 'text-[#000000] hover:bg-[#F2F2F2]',
                  )}
                >
                  <AreaIcon area={dest.id} className="h-4 w-4" />
                  <span>{dest.label}</span>
                </Link>
              ) : (
                <span
                  title={`${dest.description} (previsto para ${dest.enabledInStage})`}
                  className="inline-flex min-h-[44px] cursor-default items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold text-[#595959]"
                >
                  <AreaIcon area={dest.id} className="h-4 w-4" />
                  <span>{dest.label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {overflowItems.length > 0 ? (
        <div ref={exploreContainerRef} className="relative ml-1">
          <button
            ref={exploreTriggerRef}
            type="button"
            aria-expanded={exploreOpen}
            aria-haspopup="menu"
            onClick={() => setExploreOpen((prev) => !prev)}
            className={cn(
              'inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-bold transition-colors',
              exploreOpen
                ? 'border-[#000000] bg-[#000000] text-[#FFFFFF]'
                : 'border-[#D9D9D9] bg-[#FFFFFF] text-[#000000] hover:border-[#000000]',
            )}
          >
            <span>Explorar</span>
            <span aria-hidden="true" className="text-xs">
              {exploreOpen ? '▴' : '▾'}
            </span>
          </button>

          {exploreOpen ? (
            <div
              role="menu"
              aria-label="Mais seções da Orbyze"
              className="absolute right-0 top-full z-40 mt-2 w-80 rounded-2xl border-2 border-[#000000] bg-[#FFFFFF] p-2 shadow-lg"
            >
              {overflowItems.map((dest) => {
                const active = isActivePath(activePath, dest.href);
                if (dest.publicEnabled) {
                  return (
                    <Link
                      key={dest.id}
                      href={dest.href}
                      role="menuitem"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setExploreOpen(false)}
                      className={cn(
                        'flex min-h-[44px] items-start gap-3 rounded-xl px-3 py-2.5 transition-colors',
                        active
                          ? 'bg-[#000000] text-[#FFFFFF]'
                          : 'text-[#000000] hover:bg-[#F2F2F2]',
                      )}
                    >
                      <AreaIcon area={dest.id} className="mt-0.5 h-5 w-5" />
                      <div className="min-w-0">
                        <span className="block text-sm font-bold">{dest.fullName}</span>
                        <span
                          className={cn(
                            'mt-0.5 block text-xs',
                            active ? 'text-[#F2F2F2]' : 'text-[#595959]',
                          )}
                        >
                          {dest.description}
                        </span>
                      </div>
                    </Link>
                  );
                }
                return (
                  <div
                    key={dest.id}
                    role="menuitem"
                    aria-disabled="true"
                    className="flex min-h-[44px] items-start gap-3 rounded-xl px-3 py-2.5 text-[#595959]"
                  >
                    <AreaIcon area={dest.id} className="mt-0.5 h-5 w-5" />
                    <div className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-bold text-[#000000]">
                        {dest.fullName}
                        <span className="font-mono-label rounded bg-[#F2F2F2] px-1.5 py-0.5 text-[10px] uppercase text-[#595959]">
                          {dest.enabledInStage}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-xs text-[#595959]">
                        {dest.description}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </nav>
  );
}

export interface SectionNavMobileDrawerProps {
  destinations: readonly NavDestination[];
  currentPathOverride?: string;
  resumeHref?: string;
  resumeLabel?: string;
  accountHref: string;
  accountLabel: string;
  triggerLabel?: string;
}

/**
 * Menu recolhível responsivo (telas < 1024px e catálogo local) com controle de foco,
 * fechamento via Escape, retorno automático do foco ao botão de abertura e agrupamento
 * por Descoberta, Aprendizagem e Participação.
 */
export function SectionNavMobileDrawer({
  destinations,
  currentPathOverride,
  resumeHref = '/#desafio-da-semana',
  resumeLabel = 'Retomar prática',
  accountHref,
  accountLabel,
  triggerLabel = 'Abrir menu de navegação',
}: SectionNavMobileDrawerProps) {
  const pathname = usePathname() || '/';
  const activePath = currentPathOverride ?? pathname;
  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const grouped = React.useMemo(() => groupDestinations(destinations), [destinations]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          ref={triggerRef}
          variant="ghost"
          size="icon"
          aria-label={triggerLabel}
          aria-expanded={open}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width={22}
            height={22}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
          >
            <path d="M4 7h16" />
            <path d="M4 12h16" />
            <path d="M4 17h16" />
          </svg>
        </Button>
      </DialogTrigger>

      <DialogContent
        variant="drawer"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          triggerRef.current?.focus();
        }}
      >
        <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-4">
          <DialogTitle className="flex items-center">
            <BrandMark variant="full" size="sm" />
          </DialogTitle>
          <DialogDescription className="sr-only">
            Menu de seções da Orbyze agrupado por Descoberta, Aprendizagem e Participação.
          </DialogDescription>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label="Fechar menu de navegação">
              <span aria-hidden="true" className="text-xl font-bold">
                ×
              </span>
            </Button>
          </DialogClose>
        </div>

        {/* Atalhos rápidos no topo do painel: retomada e conta */}
        <div className="mt-4 grid grid-cols-1 gap-2 border-b border-[#D9D9D9] pb-4">
          <Link
            href={resumeHref}
            onClick={() => setOpen(false)}
            className="inline-flex min-h-[44px] items-center justify-between rounded-full bg-[#000000] px-4 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424]"
          >
            <span>{resumeLabel}</span>
            <span aria-hidden="true">→</span>
          </Link>
          <Link
            href={accountHref}
            onClick={() => setOpen(false)}
            className="inline-flex min-h-[44px] items-center justify-between rounded-full border border-[#000000] bg-[#FFFFFF] px-4 py-2.5 text-sm font-bold text-[#000000] transition-colors hover:bg-[#F2F2F2]"
          >
            <span>{accountLabel}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <nav aria-label="Menu de áreas da Orbyze" className="mt-4 flex-1 space-y-6">
          {grouped.map((section) => (
            <div key={section.group}>
              <p className="font-mono-label text-xs font-medium uppercase tracking-widest text-[#595959]">
                {section.label}
              </p>
              <ul className="mt-2 space-y-1.5">
                {section.items.map((dest) => {
                  const active = isActivePath(activePath, dest.href);
                  return (
                    <li key={dest.id}>
                      {dest.publicEnabled ? (
                        <Link
                          href={dest.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setOpen(false)}
                          className={cn(
                            'flex min-h-[44px] items-start justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors',
                            active
                              ? 'bg-[#000000] text-[#FFFFFF]'
                              : 'text-[#000000] hover:bg-[#F2F2F2]',
                          )}
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <AreaIcon area={dest.id} className="mt-0.5 h-5 w-5" />
                            <div className="min-w-0">
                              <span className="block text-sm font-bold">{dest.label}</span>
                              <span
                                className={cn(
                                  'mt-0.5 block text-xs leading-snug',
                                  active ? 'text-[#F2F2F2]' : 'text-[#595959]',
                                )}
                              >
                                {dest.description}
                              </span>
                            </div>
                          </div>
                          {active ? (
                            <span aria-hidden="true" className="mt-0.5 shrink-0 text-sm">
                              →
                            </span>
                          ) : null}
                        </Link>
                      ) : (
                        <div className="flex min-h-[44px] items-start gap-3 rounded-xl border border-dashed border-[#D9D9D9] px-3 py-2.5 text-[#595959]">
                          <AreaIcon area={dest.id} className="mt-0.5 h-5 w-5" />
                          <div className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#000000]">
                              {dest.label}
                              <span className="font-mono-label rounded bg-[#F2F2F2] px-1.5 py-0.5 text-[10px] uppercase text-[#595959]">
                                {dest.enabledInStage}
                              </span>
                            </span>
                            <span className="mt-0.5 block text-xs leading-snug text-[#595959]">
                              {dest.description}
                            </span>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </DialogContent>
    </Dialog>
  );
}
