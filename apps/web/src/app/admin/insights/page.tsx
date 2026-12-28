import Link from 'next/link';
import type { Metadata } from 'next';
import { AppShell } from '@/components/orbyze/AppShell';
import { getServerCurrentProfile } from '@/lib/server-session';
import { formatDate, getInsights, type Fraction, type PrivateInsights } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Indicadores do piloto — Orbyze',
  robots: { index: false, follow: false },
};
function Rate({ label, value, target }: { label: string; value: Fraction; target: string }) {
  return (
    <article className="rounded-xl border border-black p-6">
      <h2 className="font-bold">{label}</h2>
      <p className="mt-4 text-3xl font-bold">
        {value.rate === null
          ? 'Sem base para calcular'
          : `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value.rate * 100)}%`}
      </p>
      <p className="mt-2 text-sm text-[#595959]">
        {value.numerator} / {value.denominator} pessoas · Meta a testar: {target}
      </p>
    </article>
  );
}
export default async function AdminInsightsPage() {
  const profile = await getServerCurrentProfile().catch(() => null);
  if (!profile?.emailVerified || !profile.roles.includes('admin'))
    return (
      <AppShell sectionTitle="Insights" currentProfile={profile}>
        <div className="max-w-xl py-10">
          <h1 className="text-3xl font-bold">Acesso restrito</h1>
          <p className="mt-4">
            O painel do piloto exige conta administradora com e-mail confirmado.
          </p>
          <Link className="mt-4 inline-block underline" href="/entrar?returnTo=%2Fadmin%2Finsights">
            Entrar
          </Link>
        </div>
      </AppShell>
    );
  const data = await getInsights<PrivateInsights>(true);
  return (
    <AppShell sectionTitle="Insights" currentProfile={profile}>
      <header className="mb-10 space-y-4 border-b border-[#d9d9d9] pb-8">
        <p className="font-mono-label text-xs font-bold uppercase tracking-widest text-[#595959]">
          ORBYZE INSIGHTS · ÁREA ADMINISTRATIVA
        </p>
        <h1 className="text-3xl font-bold sm:text-5xl">Acompanhamento do piloto</h1>
        <p className="max-w-2xl text-[#595959]">
          Quatro semanas de prática, aprendizado e retorno. As metas são hipóteses para testar
          durante o piloto.
        </p>
      </header>
      {!data ? (
        <p role="alert">Não foi possível carregar os indicadores. Tente novamente mais tarde.</p>
      ) : (
        <>
          <p className="mb-6 text-sm text-[#595959]">
            Período da coorte: {formatDate(data.periodStart, data.timeZone)} até{' '}
            {formatDate(data.periodEnd, data.timeZone)} (fim não incluído). Fuso: {data.timeZone}.
            Atualizado em {formatDate(data.updatedAt, data.timeZone)}.
          </p>
          <div className="grid gap-4 lg:grid-cols-3">
            <Rate
              label="Conclusão do primeiro exercício"
              value={data.rates.completion}
              target="60%"
            />
            <Rate
              label="Acerto do segundo caso na primeira tentativa"
              value={data.rates.secondCase}
              target="70%"
            />
            <Rate
              label="Retorno para outra prática em 1 a 7 dias"
              value={data.rates.return}
              target="25%"
            />
          </div>
          <section className="mt-12">
            <h2 className="text-2xl font-bold">Pessoas que concluíram por semana</h2>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-black">
                    <th className="py-3">Semana local</th>
                    <th className="py-3">Pessoas</th>
                  </tr>
                </thead>
                <tbody>
                  {data.weekly.map((week) => (
                    <tr key={week.start} className="border-b border-[#d9d9d9]">
                      <td className="py-3">
                        {formatDate(week.start, data.timeZone)} –{' '}
                        {formatDate(week.end, data.timeZone)}
                      </td>
                      <td className="py-3 font-bold">{week.people}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <p className="mt-8 text-sm text-[#595959]">
            O retorno considera apenas pessoas com sete dias completos de observação. Visitantes sem
            conta podem ser contados mais de uma vez em navegadores ou dispositivos diferentes.
          </p>
        </>
      )}
    </AppShell>
  );
}
