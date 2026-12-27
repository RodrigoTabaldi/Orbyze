import Link from 'next/link';
import { AppShell } from '@/components/orbyze/AppShell';
import { AreaIcon } from '@/components/orbyze/AreaIcon';
import { ArticleCard } from '@/components/orbyze/ArticleCard';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { OrbitalAccentLines } from '@/components/orbyze/BrandMark';
import { ProgressSummary } from '@/components/orbyze/ProgressSummary';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { fetchPublishedArticles } from '@/lib/api-client';
import { ORBYZE_NAV_DESTINATIONS } from '@/lib/navigation';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams?: Promise<{
    topic?: string;
    q?: string;
  }>;
}

const GOAL_CARDS = [
  {
    key: 'estudos',
    title: 'Estudar com IA',
    description: 'Definir perguntas, localizar evidências e revisar conceitos com apoio de fontes.',
    href: '/?topic=estudos#ultimas-do-radar',
  },
  {
    key: 'trabalho',
    title: 'Organizar meu trabalho',
    description: 'Transformar atas em tarefas e conferir responsáveis e prazos sem invenções.',
    href: '/?topic=trabalho#ultimas-do-radar',
  },
  {
    key: 'desenvolvimento',
    title: 'Criar uma aplicação',
    description:
      'Integrar modelos, consultar documentos e testar abstenção quando falta evidência.',
    href: '/?topic=desenvolvimento#ultimas-do-radar',
  },
] as const;

const TOPIC_FILTERS = [
  { label: 'Todos', value: undefined },
  { label: 'Trabalho', value: 'trabalho' },
  { label: 'Estudos', value: 'estudos' },
  { label: 'Desenvolvimento', value: 'desenvolvimento' },
] as const;

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = searchParams ? await searchParams : {};
  const activeTopic = params.topic?.trim().toLowerCase() || undefined;
  const searchQuery = params.q?.trim() || undefined;

  const [currentProfile, articlesResponse] = await Promise.all([
    getServerCurrentProfile().catch(() => null),
    fetchPublishedArticles({ limit: 3, topic: activeTopic }),
  ]);

  const rawItems = articlesResponse.result.ok ? articlesResponse.result.data.items : [];
  const visibleItems = searchQuery
    ? rawItems.filter(
        (item) =>
          item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (item.summary ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          (item.topic ?? '').toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : rawItems;

  const articlesStatus = !articlesResponse.result.ok
    ? 'error'
    : visibleItems.length === 0
      ? 'empty'
      : 'success';

  const sevenAreas = ORBYZE_NAV_DESTINATIONS.filter(
    (d) => d.id !== 'inicio' && d.id !== 'meu-espaco',
  );

  return (
    <AppShell sectionTitle="Início" currentProfile={currentProfile}>
      {searchQuery ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#000000] bg-[#F2F2F2] px-5 py-3.5">
          <p className="text-sm text-[#000000]">
            Filtro ativo na página inicial:{' '}
            <strong className="font-bold">&ldquo;{searchQuery}&rdquo;</strong>
          </p>
          <Link
            href="/"
            className="font-mono-label text-xs font-medium uppercase text-[#000000] underline underline-offset-4"
          >
            Limpar busca
          </Link>
        </div>
      ) : null}

      {/* Composição principal em grade de 12 colunas (Manual Visual p. 10) */}
      <section
        id="desafio-da-semana"
        aria-labelledby="titulo-principal"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8"
      >
        {/* Destaque editorial escuro (7 colunas no desktop) */}
        <div
          data-contrast="dark"
          className="orbyze-surface-dark relative flex flex-col justify-between overflow-hidden rounded-2xl bg-[#000000] p-6 text-[#FFFFFF] sm:p-8 lg:col-span-7 lg:p-10"
        >
          <OrbitalAccentLines className="absolute -bottom-20 -right-16 h-80 w-80 text-[#FFFFFF]" />

          <div className="relative z-10 space-y-4">
            <p className="font-mono-label text-xs font-medium uppercase tracking-widest text-[#F2F2F2]/80">
              ORBYZE LABS / DESAFIO DE 3 MIN
            </p>
            <h1
              id="titulo-principal"
              className="max-w-xl text-4xl font-bold leading-[1.11] tracking-tight text-[#FFFFFF] sm:text-5xl sm:leading-[1.08]"
            >
              A IA inventou um prazo. Você perceberia?
            </h1>
            <p className="max-w-[56ch] text-base leading-relaxed text-[#F2F2F2]/85 sm:text-lg">
              Entenda a IA. Teste na prática. Compare o resumo gerado com a ata original, confira
              fontes verificadas e avance no seu ritmo — sem cadastro obrigatório.
            </p>
          </div>

          <div className="relative z-10 mt-8 flex flex-wrap items-center gap-3">
            <Button asChild variant="inverted" size="lg">
              <Link href="#ultimas-do-radar">
                <span>Testar agora</span>
                <span aria-hidden="true">→</span>
              </Link>
            </Button>
            <Badge variant="inverted">Piloto gratuito · Sem IA paga</Badge>
          </div>
        </div>

        {/* Coluna direita: Últimas do Radar (5 colunas no desktop) */}
        <section
          id="ultimas-do-radar"
          aria-labelledby="titulo-radar"
          className="flex flex-col justify-between rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-6 lg:col-span-5"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="titulo-radar" className="text-2xl font-bold text-[#000000]">
                Últimas do Radar
              </h2>
              <span className="font-mono-label text-xs uppercase text-[#595959]">API · UTC</span>
            </div>

            {/* Filtros por parâmetros de URL (sem estado duplicado) */}
            <nav aria-label="Filtrar artigos por tema" className="mt-4 flex flex-wrap gap-1.5">
              {TOPIC_FILTERS.map((filter) => {
                const isSelected = activeTopic === filter.value;
                const href = filter.value
                  ? `/?topic=${filter.value}#ultimas-do-radar`
                  : '/#ultimas-do-radar';
                return (
                  <Link
                    key={filter.label}
                    href={href}
                    aria-current={isSelected ? 'true' : undefined}
                    className={
                      isSelected
                        ? 'font-mono-label inline-flex min-h-[36px] items-center rounded-full bg-[#000000] px-3 py-1 text-xs font-medium uppercase text-[#FFFFFF]'
                        : 'font-mono-label inline-flex min-h-[36px] items-center rounded-full border border-[#D9D9D9] bg-[#FFFFFF] px-3 py-1 text-xs font-medium uppercase text-[#000000] hover:border-[#000000]'
                    }
                  >
                    {filter.label}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-4">
              <AsyncState
                status={articlesStatus}
                emptyTitle="Nenhum artigo neste filtro"
                emptyDescription="Não há publicações para o tema ou termo informado. Limpe o filtro para ver os artigos recentes."
                emptyAction={
                  <Button asChild variant="outline" size="sm">
                    <Link href="/#ultimas-do-radar">Ver todos os artigos</Link>
                  </Button>
                }
                errorTitle="Radar temporariamente indisponível"
                errorDescription="Não foi possível carregar as últimas publicações agora. O restante da navegação continua disponível."
                skeletonCount={3}
                skeletonHeightClass="h-8"
              >
                <div className="divide-y divide-[#D9D9D9]">
                  {visibleItems.map((article) => (
                    <ArticleCard
                      key={article.id}
                      article={article}
                      href={`/radar/${article.slug}`}
                      compact
                    />
                  ))}
                </div>
              </AsyncState>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <Link
              href="/radar"
              className="font-mono-label text-xs font-medium uppercase text-[#000000] underline underline-offset-4"
            >
              Ver todo o Radar →
            </Link>
            <span className="font-mono-label text-[11px] text-[#595959]">@orbyze/contracts</span>
          </div>
        </section>
      </section>

      {/* Três caminhos práticos por objetivo (Manual Visual p. 10) */}
      <section aria-labelledby="titulo-objetivos" className="mt-10">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono-label text-xs uppercase tracking-widest text-[#595959]">
              QUAL É SEU OBJETIVO?
            </p>
            <h2
              id="titulo-objetivos"
              className="mt-1 text-2xl font-bold text-[#000000] sm:text-3xl"
            >
              Comece por uma tarefa concreta
            </h2>
          </div>
        </div>

        <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {GOAL_CARDS.map((goal) => (
            <li key={goal.key}>
              <Link
                href={goal.href}
                className="group flex min-h-[112px] h-full flex-col justify-between rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-6 transition-colors hover:border-[#000000] hover:bg-[#FFFFFF]"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-bold text-[#000000]">{goal.title}</h3>
                  <span
                    aria-hidden="true"
                    className="shrink-0 font-mono-label text-base text-[#000000] transition-transform duration-[var(--orbyze-motion-fast)] group-hover:translate-x-1"
                  >
                    →
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#595959]">{goal.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Retomada de prática + mapa das 7 áreas */}
      <section
        aria-labelledby="titulo-areas"
        className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8"
      >
        <div className="lg:col-span-4">
          <ProgressSummary
            trackLabel="ACADEMY / TRILHA EM DESTAQUE"
            title="IA no trabalho"
            description="Transforme atas em planos de ação conferindo responsáveis e prazos com gabarito revisado."
            completed={0}
            total={2}
            nextPracticeTitle="A IA inventou um prazo. Você perceberia?"
            resumeHref={currentProfile ? '/conta' : '/entrar'}
          />
        </div>

        <div className="lg:col-span-8">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono-label text-xs uppercase tracking-widest text-[#595959]">
                SETE ÁREAS, UMA MARCA
              </p>
              <h2 id="titulo-areas" className="mt-1 text-2xl font-bold text-[#000000] sm:text-3xl">
                Jornada conectada em português
              </h2>
            </div>
            <p className="text-xs text-[#595959]">
              Áreas públicas serão ativadas no menu conforme cada etapa do piloto.
            </p>
          </div>

          <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {sevenAreas.map((area) => (
              <li
                key={area.id}
                className="flex items-start gap-3.5 rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-4"
              >
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2F2F2] text-[#000000]">
                  <AreaIcon area={area.id} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#000000]">{area.fullName}</h3>
                    <Badge variant="subtle">{area.enabledInStage}</Badge>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-[#595959]">{area.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </AppShell>
  );
}
