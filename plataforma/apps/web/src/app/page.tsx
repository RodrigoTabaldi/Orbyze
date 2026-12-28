import type { Metadata } from 'next';
import Link from 'next/link';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { AppShell } from '@/components/orbyze/AppShell';
import { AreaIcon } from '@/components/orbyze/AreaIcon';
import { ArticleCard } from '@/components/orbyze/ArticleCard';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { OrbitalAccentLines } from '@/components/orbyze/BrandMark';
import { HomeResumeBanner } from '@/components/orbyze/HomeResumeBanner';
import { Badge } from '@/components/ui/badge';
import { resolveInternalApiUrl } from '@/lib/api-client';
import { ORBYZE_NAV_DESTINATIONS } from '@/lib/navigation';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Orbyze — Tudo sobre inteligência artificial, em um só lugar',
  description:
    'Comece por um desafio prático de 3 minutos, acompanhe leituras verificadas do Radar e escolha seu objetivo na Orbyze.',
  alternates: {
    canonical: '/',
  },
};

const GOAL_CARDS = [
  {
    key: 'estudos',
    title: 'Estudar com IA',
    description: 'Definir perguntas, localizar evidências e revisar conceitos com apoio de fontes.',
    href: '/academy/estudos',
  },
  {
    key: 'trabalho',
    title: 'Organizar meu trabalho',
    description: 'Transformar atas em tarefas e conferir responsáveis e prazos sem invenções.',
    href: '/academy/trabalho',
  },
  {
    key: 'desenvolvimento',
    title: 'Criar uma aplicação',
    description:
      'Integrar modelos, consultar documentos e testar abstenção quando falta evidência.',
    href: '/academy/desenvolvimento',
  },
] as const;

export default async function HomePage() {
  const client = createOrbyzePublicClient({
    baseUrl: resolveInternalApiUrl(),
    timeoutMs: 2500,
    fetchImpl: (input, init) => {
      const rest = { ...(init ?? {}) };
      delete rest.cache;
      return fetch(input, { ...rest, next: { revalidate: 60 } } as RequestInit);
    },
  });

  const [articlesRes, exercisesRes, guidesRes] = await Promise.allSettled([
    client.listPublishedArticles({ limit: 3 }),
    client.listPublishedExercises(),
    client.listPublishedGuides(),
  ]);

  const radarItems =
    articlesRes.status === 'fulfilled' && articlesRes.value.ok ? articlesRes.value.data.items : [];

  const articlesOk = articlesRes.status === 'fulfilled' && articlesRes.value.ok;

  const exercises =
    exercisesRes.status === 'fulfilled' && exercisesRes.value.ok
      ? exercisesRes.value.data.items
      : [];

  const guides =
    guidesRes.status === 'fulfilled' && guidesRes.value.ok ? guidesRes.value.data.items : [];

  const targetExercise = exercises.find((ex) => ex.slug === 'trabalho-prazo-inventado-ata');
  const firstGuide = guides[0];
  const latestArticle = radarItems[0];

  const challengeHref = targetExercise
    ? `/labs/${targetExercise.slug}`
    : firstGuide
      ? `/academy/${firstGuide.slug}`
      : latestArticle
        ? `/radar/${latestArticle.slug}`
        : '/labs/trabalho-prazo-inventado-ata';

  const challengeMinutes = 3;

  const articlesStatus = !articlesOk ? 'error' : radarItems.length === 0 ? 'empty' : 'success';

  const sevenAreas = ORBYZE_NAV_DESTINATIONS.filter(
    (d) => d.id !== 'inicio' && d.id !== 'meu-espaco',
  );

  return (
    <AppShell>
      {/* Bloco público principal: desktop 1280px (7 cols destaque + 5 cols Radar, caminhos abaixo); mobile 360px (desafio -> caminhos -> leituras) */}
      <section
        aria-label="Início orientado por tarefas"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        {/* 1. Cartão de destaque (mobile order-1, desktop lg:order-1 lg:col-span-7) */}
        <div className="order-1 relative overflow-hidden rounded-3xl border border-[#000000] bg-[#FFFFFF] p-6 sm:p-8 lg:order-1 lg:col-span-7">
          <div className="pointer-events-none absolute -right-12 -top-12 opacity-20">
            <OrbitalAccentLines />
          </div>
          <div className="relative flex h-full flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="inverted">{challengeMinutes} MIN</Badge>
                <span className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
                  Desafio rápido · Orbyze Labs
                </span>
              </div>
              <h1 className="mt-4 max-w-2xl text-2xl font-bold tracking-tight text-[#000000] sm:text-3xl lg:text-4xl">
                A IA inventou um prazo. Você perceberia?
              </h1>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-[#595959]">
                Compare uma ata de reunião real com o resumo gerado por modelo e descubra onde datas
                e responsáveis costumam ser inventados.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href={challengeHref}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#000000] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1F1F1F] sm:w-auto"
              >
                Testar agora
              </Link>
              <Link
                href="/buscar"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#000000] bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#000000] transition-colors hover:bg-[#F2F2F2] sm:w-auto"
              >
                Buscar conteúdos
              </Link>
            </div>
          </div>
        </div>

        {/* 2. Leituras recentes do Radar (mobile order-3, desktop lg:order-2 lg:col-span-5) */}
        <aside
          aria-label="Leituras recentes do Radar"
          className="order-3 rounded-3xl border border-[#D9D9D9] bg-[#F2F2F2] p-5 sm:p-6 lg:order-2 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
                Orbyze Radar
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-[#000000]">Leituras recentes</h2>
            </div>
            <Link
              href="/radar"
              className="text-xs font-semibold text-[#000000] underline underline-offset-4"
            >
              Ver todas
            </Link>
          </div>

          <div className="mt-4">
            <AsyncState
              status={articlesStatus}
              errorTitle="Leituras indisponíveis"
              errorDescription="Não foi possível carregar as leituras do Radar agora."
              emptyTitle="Nenhuma leitura publicada"
              emptyDescription="As análises do Radar aparecerão aqui assim que forem publicadas."
            >
              <div className="space-y-3">
                {radarItems.slice(0, 3).map((article) => (
                  <ArticleCard key={article.id} article={article} href={`/radar/${article.slug}`} />
                ))}
              </div>
            </AsyncState>
          </div>
        </aside>

        {/* 3. Três caminhos por objetivo (mobile order-2, desktop lg:order-3 lg:col-span-12) */}
        <section aria-label="Caminhos por objetivo" className="order-2 lg:order-3 lg:col-span-12">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-xl font-bold text-[#000000]">Escolha seu objetivo</h2>
            <span className="font-mono-label text-xs uppercase text-[#595959]">Guias práticos</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {GOAL_CARDS.map((goal) => (
              <Link
                key={goal.key}
                href={goal.href}
                className="group flex flex-col justify-between rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 transition-colors hover:border-[#000000]"
              >
                <div>
                  <h3 className="text-lg font-bold text-[#000000] group-hover:underline">
                    {goal.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#595959]">{goal.description}</p>
                </div>
                <span className="font-mono-label mt-4 text-xs uppercase tracking-wider text-[#000000]">
                  Abrir guia &rarr;
                </span>
              </Link>
            ))}
          </div>
        </section>
      </section>

      {/* Retomada pessoal carregada no cliente com espaço reservado (sem vazar sessão no HTML público) */}
      <div className="mt-6">
        <HomeResumeBanner />
      </div>

      {/* Mapa das áreas da Orbyze */}
      <section aria-label="Áreas da Orbyze" className="mt-10 border-t border-[#D9D9D9] pt-8">
        <h2 className="text-lg font-bold text-[#000000]">Explore a plataforma</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sevenAreas.map((area) => (
            <Link
              key={area.id}
              href={area.publicEnabled ? area.href : '/buscar'}
              className="flex items-start gap-3 rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-4 transition-colors hover:border-[#000000]"
            >
              <AreaIcon area={area.id} className="mt-0.5 text-[#000000]" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#000000]">{area.fullName}</p>
                <p className="mt-1 text-xs text-[#595959]">{area.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
