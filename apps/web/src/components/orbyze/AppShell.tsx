import * as React from 'react';
import Link from 'next/link';
import type { CurrentUserProfile } from '@orbyze/contracts';
import { getNavigationDestinations } from '@/lib/navigation';
import { cn } from '@/lib/cn';
import { BrandMark } from './BrandMark';
import { SearchTrigger } from './SearchTrigger';
import { SectionNavDesktop, SectionNavMobileDrawer } from './SectionNav';

export interface AppShellProps {
  children: React.ReactNode;
  /** Título curto da seção exibido em telas estreitas ao lado da marca */
  sectionTitle?: string;
  /** Perfil da sessão atual resolvido no servidor (nunca em cache global compartilhado) */
  currentProfile?: CurrentUserProfile | null;
  /** Somente true no catálogo de desenvolvimento para testar todos os 9 destinos */
  includeUpcomingNav?: boolean;
  /** Permite fixar o caminho ativo em demonstrações */
  currentPathOverride?: string;
  className?: string;
}

export function AppShell({
  children,
  sectionTitle,
  currentProfile = null,
  includeUpcomingNav = false,
  currentPathOverride,
  className,
}: AppShellProps) {
  const destinations = getNavigationDestinations({ includeUpcoming: includeUpcomingNav });
  const isDev = process.env.NODE_ENV !== 'production';
  const accountHref = currentProfile ? '/conta' : '/entrar';
  const accountLabel = currentProfile ? currentProfile.displayName : 'Entrar';

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFFFF] text-[#000000]">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-full focus:bg-[#000000] focus:px-5 focus:py-2 focus:text-sm focus:font-bold focus:text-[#FFFFFF]"
      >
        Pular para o conteúdo principal
      </a>

      <header className="border-b border-[#D9D9D9] bg-[#FFFFFF]">
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {/* Esquerda: Marca (e título de seção no celular) */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              aria-label="Orbyze — Ir para a página inicial"
              className="inline-flex min-h-[44px] items-center rounded-lg px-1"
            >
              <BrandMark variant="full" size="md" />
            </Link>
            {sectionTitle ? (
              <span className="font-mono-label truncate border-l border-[#D9D9D9] pl-3 text-xs font-medium uppercase tracking-wider text-[#595959] lg:hidden">
                {sectionTitle}
              </span>
            ) : null}
          </div>

          {/* Centro: Seções em telas largas (>= 1024px) */}
          <SectionNavDesktop
            destinations={destinations}
            maxInline={includeUpcomingNav ? 5 : 7}
            currentPathOverride={currentPathOverride}
          />

          {/* Direita: Busca + Conta (desktop) / Busca + Menu recolhível (mobile/tablet) */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <SearchTrigger includeUpcoming={includeUpcomingNav} variant="icon" />

            <Link
              href="/meu-espaco"
              className="hidden min-h-[44px] items-center rounded-full border border-[#D9D9D9] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#000000] transition-colors hover:border-[#000000] lg:inline-flex"
            >
              Meu espaço
            </Link>

            <Link
              href={accountHref}
              className="hidden min-h-[44px] items-center gap-2 rounded-full bg-[#000000] px-5 py-2 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424] lg:inline-flex"
            >
              <span className="max-w-[140px] truncate">{accountLabel}</span>
              <span aria-hidden="true">→</span>
            </Link>

            <div className="lg:hidden">
              <SectionNavMobileDrawer
                destinations={destinations}
                currentPathOverride={currentPathOverride}
                accountHref={accountHref}
                accountLabel={
                  currentProfile
                    ? `Minha conta (${currentProfile.displayName})`
                    : 'Entrar ou criar conta'
                }
              />
            </div>
          </div>
        </div>
      </header>

      <main
        id="conteudo-principal"
        tabIndex={-1}
        className={cn(
          'mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 focus:outline-none sm:px-6 sm:py-12 lg:px-8',
          className,
        )}
      >
        {children}
      </main>

      <footer className="mt-12 border-t border-[#D9D9D9] bg-[#FFFFFF]">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col justify-between gap-4 px-4 py-8 text-xs text-[#595959] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <BrandMark variant="symbol" size="sm" />
            <span>Orbyze — Tudo sobre inteligência artificial, em um só lugar.</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <span className="font-mono-label uppercase">PT-BR · PILOTO GRATUITO</span>
            {currentProfile?.emailVerified && currentProfile.roles.includes('admin') ? (
              <Link
                href="/admin/insights"
                className="font-mono-label text-[#000000] underline underline-offset-4"
              >
                Painel do piloto
              </Link>
            ) : null}
            {isDev ? (
              <>
                <Link
                  href="/dev/componentes"
                  className="font-mono-label text-[#000000] underline underline-offset-4"
                >
                  Catálogo UI
                </Link>
                <Link
                  href="/dev/artigos"
                  className="font-mono-label text-[#000000] underline underline-offset-4"
                >
                  Artigos API
                </Link>
                <Link
                  href="/dev/diagnostico"
                  className="font-mono-label text-[#000000] underline underline-offset-4"
                >
                  Diagnóstico
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </footer>
    </div>
  );
}
