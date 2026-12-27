import Link from 'next/link';
import type { ReactNode } from 'react';

interface AuthShellProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
}

export function AuthShell({ eyebrow, title, description, children }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#000000]">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-[#000000] focus:px-4 focus:py-2 focus:text-sm focus:text-[#FFFFFF]"
      >
        Pular para o conteúdo principal
      </a>

      <header className="border-b border-[#D9D9D9] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="inline-flex items-center py-1" aria-label="Orbyze — Início">
            <img
              src="/brand/Orbyze.svg"
              alt="Orbyze"
              width={136}
              height={34}
              className="h-8 w-auto"
            />
          </Link>

          <nav aria-label="Navegação da conta" className="flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center px-3 text-sm font-medium text-[#000000] underline-offset-4 hover:underline"
            >
              Início
            </Link>
            <Link
              href="/entrar"
              className="inline-flex min-h-[44px] items-center border border-[#000000] px-4 text-sm font-bold text-[#000000] transition-colors hover:bg-[#000000] hover:text-[#FFFFFF]"
            >
              Entrar
            </Link>
            <Link
              href="/conta"
              className="inline-flex min-h-[44px] items-center bg-[#F2F2F2] px-4 text-sm font-medium text-[#000000] transition-colors hover:bg-[#E5E5E5]"
            >
              Minha conta
            </Link>
          </nav>
        </div>
      </header>

      <main id="conteudo-principal" className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-xl">
          <section className="relative overflow-hidden border border-[#000000] bg-[#FFFFFF] p-6 sm:p-10">
            <svg
              aria-hidden="true"
              viewBox="0 0 360 160"
              className="pointer-events-none absolute -right-12 -top-10 h-40 w-auto opacity-10"
              fill="none"
            >
              <ellipse
                cx="220"
                cy="80"
                rx="140"
                ry="44"
                transform="rotate(-14 220 80)"
                stroke="#000000"
                strokeWidth="1.5"
              />
              <ellipse
                cx="220"
                cy="80"
                rx="96"
                ry="30"
                transform="rotate(-14 220 80)"
                stroke="#000000"
                strokeWidth="1.5"
              />
            </svg>

            <p className="font-mono-label text-xs font-medium uppercase tracking-widest text-[#595959]">
              {eyebrow}
            </p>
            <h1 className="mt-3 text-3xl font-bold leading-tight text-[#000000]">{title}</h1>
            <p className="mt-3 text-base leading-relaxed text-[#595959]">{description}</p>

            <div className="mt-8">{children}</div>
          </section>

          <p className="mt-6 text-center text-sm text-[#595959]">
            Você pode ler artigos e praticar exercícios na Orbyze sem criar uma conta.{' '}
            <Link href="/" className="font-bold text-[#000000] underline underline-offset-4">
              Continuar como visitante
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
