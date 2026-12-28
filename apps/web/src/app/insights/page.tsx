import type { Metadata } from 'next';
import { AppShell } from '@/components/orbyze/AppShell';
import { getServerCurrentProfile } from '@/lib/server-session';
import { formatDate, getInsights, type PublicInsights } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Orbyze Insights — Aprendizagem em números',
  description: 'Temas praticados pela comunidade Orbyze.',
};
export default async function InsightsPage() {
  const [profile, data] = await Promise.all([
    getServerCurrentProfile().catch(() => null),
    getInsights<PublicInsights>(),
  ]);
  return (
    <AppShell sectionTitle="Insights" currentProfile={profile}>
      <header className="mb-10 space-y-4 border-b border-[#d9d9d9] pb-8">
        <p className="font-mono-label text-xs font-bold uppercase tracking-widest text-[#595959]">
          ORBYZE INSIGHTS · APRENDIZAGEM
        </p>
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
          O que estamos praticando juntos
        </h1>
        <p className="max-w-2xl text-[#595959]">
          Pessoas que concluíram ao menos uma prática por tema nos últimos 30 dias. Para proteger a
          privacidade, mostramos apenas temas com dez ou mais participantes.
        </p>
      </header>
      {!data ? (
        <p role="alert">Não foi possível carregar os dados agora. Tente novamente mais tarde.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.topics.length ? (
              data.topics.map((topic) => (
                <article key={topic.name} className="rounded-xl border border-black p-6">
                  <h2 className="text-lg font-bold">{topic.name}</h2>
                  <p className="mt-5 text-4xl font-bold">{topic.people}</p>
                  <p className="mt-1 text-sm text-[#595959]">pessoas concluíram uma prática</p>
                </article>
              ))
            ) : (
              <p className="col-span-full rounded-xl border border-[#d9d9d9] p-6">
                Ainda não há dados suficientes
              </p>
            )}
          </div>
          <p className="mt-8 text-sm leading-6 text-[#595959]">
            Período: {formatDate(data.periodStart, data.timeZone)} até{' '}
            {formatDate(data.periodEnd, data.timeZone)} (fim não incluído). Fuso: {data.timeZone}.
            Fonte: {data.source}. Atualizado em {formatDate(data.updatedAt, data.timeZone)}.
          </p>
          <p className="mt-3 text-sm text-[#595959]">
            Visitantes sem conta podem ser contados mais de uma vez em navegadores ou dispositivos
            diferentes.
          </p>
        </>
      )}
    </AppShell>
  );
}
