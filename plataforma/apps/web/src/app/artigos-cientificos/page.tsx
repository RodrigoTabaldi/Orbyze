import type { Metadata } from 'next';
import Link from 'next/link';
import { AppShell } from '@/components/orbyze/AppShell';
import { AreaIcon } from '@/components/orbyze/AreaIcon';
import { OrbitalAccentLines } from '@/components/orbyze/BrandMark';

export const metadata: Metadata = {
  title: 'Artigos científicos sobre IA — Orbyze',
  description:
    'Um espaço para conhecer pesquisas e artigos científicos sobre inteligência artificial.',
};

export default function ScientificArticlesPage() {
  return (
    <AppShell sectionTitle="Artigos científicos">
      <div className="space-y-10">
        <header className="relative overflow-hidden rounded-3xl bg-[#000000] p-6 text-[#FFFFFF] sm:p-10">
          <OrbitalAccentLines className="absolute -bottom-32 -right-24 h-80 w-80 text-[#FFFFFF]" />
          <div className="relative max-w-3xl space-y-4">
            <p className="font-mono-label flex items-center gap-2 text-xs uppercase tracking-widest text-[#F2F2F2]">
              <AreaIcon area="artigos-cientificos" className="h-4 w-4" />
              ORBYZE · PESQUISA EM IA
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Artigos científicos</h1>
            <p className="max-w-2xl text-base leading-relaxed text-[#F2F2F2] sm:text-lg">
              Um espaço para acompanhar pesquisas e entender as ideias que movem a inteligência
              artificial.
            </p>
          </div>
        </header>
        <section
          className="rounded-2xl border border-[#D9D9D9] p-6 sm:p-8"
          aria-labelledby="acervo-titulo"
        >
          <p className="font-mono-label text-xs uppercase tracking-widest text-[#595959]">
            Acervo científico
          </p>
          <h2 id="acervo-titulo" className="mt-3 text-xl font-bold">
            Ainda não há artigos científicos publicados
          </h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-[#595959]">
            Esta área será dedicada a pesquisas com identificação de suas fontes. Enquanto isso,
            explore as notícias e os conceitos da plataforma.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/radar"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#000000] px-5 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
            >
              Ver notícias
            </Link>
            <Link
              href="/atlas"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#000000] px-5 text-sm font-bold hover:bg-[#F2F2F2]"
            >
              Explorar Atlas IA
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
