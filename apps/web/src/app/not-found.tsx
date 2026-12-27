import Link from 'next/link';
import { AppShell } from '@/components/orbyze/AppShell';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <AppShell sectionTitle="Não encontrada">
      <section
        aria-labelledby="titulo-404"
        className="mx-auto max-w-[70ch] rounded-2xl border-2 border-[#000000] bg-[#FFFFFF] p-8 sm:p-12"
      >
        <p className="font-mono-label text-xs font-medium uppercase tracking-widest text-[#595959]">
          ERRO 404 / PÁGINA INEXISTENTE
        </p>
        <h1
          id="titulo-404"
          className="mt-3 text-3xl font-bold leading-tight text-[#000000] sm:text-4xl"
        >
          Não encontramos esta página na Orbyze.
        </h1>
        <p className="orbyze-prose mt-4 text-[#595959]">
          O endereço pode ter sido digitado incorretamente ou corresponder a uma área que ainda será
          habilitada nas próximas etapas do piloto.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button asChild variant="primary">
            <Link href="/">
              <span>Voltar para o início</span>
              <span aria-hidden="true">→</span>
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/entrar">Entrar na conta</Link>
          </Button>
        </div>
      </section>
    </AppShell>
  );
}
