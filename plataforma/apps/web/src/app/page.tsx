import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { AppShell } from '@/components/orbyze/AppShell';
import { AreaIcon } from '@/components/orbyze/AreaIcon';
import { HomeResumeBanner } from '@/components/orbyze/HomeResumeBanner';
import { HomeAcademyArt } from '@/components/orbyze/HomeAcademyArt';
import { Button } from '@/components/ui/button';
import { OrbitalSymbol } from '@/components/orbyze/BrandMark';
import { resolveInternalApiUrl } from '@/lib/api-client';
import { formatUtcDatePtBr } from '@/components/orbyze/ArticleCard';
import { ORBYZE_NAV_DESTINATIONS } from '@/lib/navigation';
import { resolveNewsDestination } from '@/lib/radar-helpers';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Orbyze — Tudo sobre inteligência artificial, em um só lugar',
  description: 'Notícias, pesquisas, comunidade e aprendizado para explorar o mundo da IA.',
  alternates: { canonical: '/' },
};

const research = [
  {
    title: 'RAG e modelos de linguagem: uma revisão',
    description: 'Arquiteturas, estratégias e aplicações de geração aumentada por recuperação.',
    authors: 'Fan e outros · 2024',
    href: 'https://arxiv.org/abs/2405.06211',
    image: '/home/pesquisa-computador.jpg',
    imageAlt: 'Foto de arquivo de uma pessoa trabalhando em computadores',
  },
  {
    title: 'Agentes baseados em modelos de linguagem',
    description: 'Construção, colaboração, avaliação e desafios de agentes com LLMs.',
    authors: 'Luo e outros · 2025',
    href: 'https://arxiv.org/abs/2503.21460',
    image: '/home/rede-foto.jpg',
    imageAlt: 'Foto de arquivo de uma rede de servidores',
  },
  {
    title: 'Attention Is All You Need',
    description:
      'O artigo que apresentou a arquitetura Transformer baseada em mecanismos de atenção.',
    authors: 'Vaswani e outros · 2017',
    href: 'https://arxiv.org/abs/1706.03762',
    image: '/home/transformer-pesquisa.jpg',
    imageAlt: 'Foto de arquivo de uma pessoa trabalhando em um computador',
  },
];

const topics = [
  { label: 'Agentes de IA', query: 'agentes de IA' },
  { label: 'Modelos de linguagem', query: 'modelos de linguagem' },
  { label: 'RAG e fontes', query: 'RAG' },
  { label: 'Chips e infraestrutura', query: 'chips de IA' },
];

const sectionLink =
  'inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-[#000000] underline underline-offset-4';
const eyebrow = 'font-mono-label text-[11px] uppercase tracking-widest text-[#595959]';

export default async function HomePage() {
  const client = createOrbyzePublicClient({ baseUrl: resolveInternalApiUrl(), timeoutMs: 2500 });
  const [homeNewsResult, discussionsResult, guidesResult, profileResult] = await Promise.allSettled(
    [
      client.getPublicHomeNews(),
      client.listHubDiscussions({ limit: 3 }),
      client.listPublishedGuides(),
      getServerCurrentProfile(),
    ],
  );
  const currentProfile = profileResult.status === 'fulfilled' ? profileResult.value : null;
  const homeNewsOk =
    homeNewsResult.status === 'fulfilled' &&
    homeNewsResult.value.ok &&
    homeNewsResult.value.data !== null;
  const homeNewsItems =
    homeNewsResult.status === 'fulfilled' && homeNewsResult.value.ok && homeNewsResult.value.data
      ? homeNewsResult.value.data.items.slice(0, 6)
      : [];
  const discussions =
    discussionsResult.status === 'fulfilled' && discussionsResult.value.ok
      ? discussionsResult.value.data.items
      : [];
  const guides =
    guidesResult.status === 'fulfilled' && guidesResult.value.ok
      ? guidesResult.value.data.items.slice(0, 2)
      : [];
  const areas = ORBYZE_NAV_DESTINATIONS.filter(
    (area) => area.id !== 'inicio' && area.id !== 'meu-espaco',
  );
  const primaryNews = homeNewsItems.slice(0, 2);
  const moreNews = homeNewsItems.slice(2, 6);

  return (
    <AppShell currentProfile={currentProfile} className="max-w-[1600px] py-4 sm:py-5">
      <div className="space-y-10 sm:space-y-12">
        <header
          className="flex flex-wrap items-end justify-between gap-2 border-b border-[#D9D9D9] pb-3"
          style={{ marginBottom: '12px' }}
        >
          <div>
            <p className={eyebrow}>O universo da inteligência artificial</p>
            <h1 className="mt-2 text-base font-bold tracking-tight text-[#000000] sm:text-lg">
              Tudo sobre IA, em um só lugar.
            </h1>
          </div>
          <Link href="/buscar" className={sectionLink}>
            Explorar conteúdos <span aria-hidden="true">↗</span>
          </Link>
        </header>

        <div
          className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_290px] lg:gap-8"
          style={{ marginTop: '12px' }}
        >
          <div className="min-w-0">
            <section aria-labelledby="home-noticias" className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="home-noticias" className="text-xl font-bold text-[#000000] sm:text-2xl">
                  Notícias em destaque
                </h2>
                <Link href="/radar?type=news" className={sectionLink}>
                  Ver notícias ↗
                </Link>
              </div>
              {!homeNewsOk ? (
                <div
                  role="alert"
                  data-testid="home-news-error"
                  className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-5 text-sm text-[#000000]"
                >
                  <p className="font-bold">Não foi possível carregar as notícias em destaque.</p>
                  <p className="mt-1 text-[#595959]">
                    Você pode acessar diretamente a{' '}
                    <Link href="/radar?type=news" className="underline underline-offset-4">
                      aba Notícias do Radar
                    </Link>
                    .
                  </p>
                </div>
              ) : homeNewsItems.length === 0 ? (
                <div
                  data-testid="home-news-empty"
                  className="rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] p-5 text-sm text-[#595959]"
                >
                  <p className="font-bold text-[#000000]">
                    Nenhuma notícia elegível publicada no momento.
                  </p>
                  <p className="mt-1">
                    Explore análises e guias publicados no{' '}
                    <Link href="/radar" className="text-[#000000] underline underline-offset-4">
                      Orbyze Radar
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <>
                  <div
                    aria-label="Notícias principais"
                    data-testid="home-news-primary"
                    className="grid gap-4 border-b border-[#D9D9D9] pb-3 sm:grid-cols-2"
                  >
                    {primaryNews.map((item) => {
                      const displayDate = formatUtcDatePtBr(item.eventDate ?? item.publishedAt);
                      const dest = resolveNewsDestination(item.slug, item.sourceUrl);
                      const cardContent = (
                        <>
                          <div className="home-news-primary-image relative aspect-[16/9] overflow-hidden rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] 2xl:aspect-[16/10]">
                            {item.imageAuthorized && item.imageUrl ? (
                              <Image
                                src={item.imageUrl}
                                alt={item.imageAlt ?? item.title}
                                fill
                                priority
                                sizes="(min-width: 1024px) 18vw, (min-width: 640px) 20vw, 40vw"
                                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-[#000000] text-[#FFFFFF]">
                                <OrbitalSymbol className="h-8 w-8 opacity-80" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className={eyebrow}>
                              {item.sourceLabel} · {displayDate}
                              {item.topic ? ` · ${item.topic}` : ''}
                            </p>
                            <h3 className="mt-2 text-base font-bold leading-tight text-[#000000] transition-opacity group-hover:opacity-70 xl:text-lg 2xl:text-xl">
                              {item.title}{' '}
                              <span aria-hidden="true">{dest.external ? '↗' : '→'}</span>
                            </h3>
                            {item.summary ? (
                              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#595959]">
                                {item.summary}
                              </p>
                            ) : null}
                          </div>
                        </>
                      );
                      const linkClass =
                        'group grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-3';
                      return (
                        <article key={item.contentId}>
                          {dest.external ? (
                            <a
                              href={dest.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={linkClass}
                            >
                              {cardContent}
                            </a>
                          ) : (
                            <Link href={dest.href} className={linkClass}>
                              {cardContent}
                            </Link>
                          )}
                        </article>
                      );
                    })}
                  </div>
                  {moreNews.length > 0 ? (
                    <div
                      aria-label="Mais notícias"
                      data-testid="home-news-secondary"
                      className="mt-3 grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-4"
                    >
                      {moreNews.map((item) => {
                        const displayDate = formatUtcDatePtBr(item.eventDate ?? item.publishedAt);
                        const dest = resolveNewsDestination(item.slug, item.sourceUrl);
                        const cardContent = (
                          <>
                            <div className="home-news-secondary-image relative aspect-[4/3] overflow-hidden rounded-lg border border-[#D9D9D9] bg-[#F2F2F2] sm:aspect-[16/6] 2xl:aspect-[16/7]">
                              {item.imageAuthorized && item.imageUrl ? (
                                <Image
                                  src={item.imageUrl}
                                  alt={item.imageAlt ?? item.title}
                                  fill
                                  sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 112px"
                                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-[#000000] text-[#FFFFFF]">
                                  <OrbitalSymbol className="h-6 w-6 opacity-80" />
                                </div>
                              )}
                            </div>
                            <div className="sm:mt-3">
                              <p className={eyebrow}>
                                {item.sourceLabel} · {displayDate}
                              </p>
                              <h3 className="mt-1.5 text-[15px] font-bold leading-snug text-[#000000] transition-opacity group-hover:opacity-70 2xl:text-base">
                                {item.title}{' '}
                                <span aria-hidden="true">{dest.external ? '↗' : '→'}</span>
                              </h3>
                            </div>
                          </>
                        );
                        const linkClass =
                          'group grid grid-cols-[112px_minmax(0,1fr)] gap-3 sm:block';
                        return (
                          <article key={item.contentId}>
                            {dest.external ? (
                              <a
                                href={dest.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={linkClass}
                              >
                                {cardContent}
                              </a>
                            ) : (
                              <Link href={dest.href} className={linkClass}>
                                {cardContent}
                              </Link>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  ) : null}
                </>
              )}
            </section>

            <section
              aria-labelledby="home-pesquisa"
              className="mt-4 border-t border-[#D9D9D9] pt-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id="home-pesquisa" className="text-lg font-bold text-[#000000]">
                  Artigos científicos
                </h2>
                <Link
                  href="/artigos-cientificos"
                  className="text-xs font-bold text-[#000000] underline underline-offset-4"
                >
                  Ver área ↗
                </Link>
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {research.map((item) => (
                  <article
                    key={item.href}
                    className="overflow-hidden rounded-lg border border-[#D9D9D9]"
                  >
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex h-full gap-3"
                    >
                      <div className="home-research-image relative min-h-[68px] w-[80px] shrink-0 overflow-hidden bg-[#000000] 2xl:min-h-[72px] 2xl:w-[96px]">
                        <Image
                          src={item.image}
                          alt={item.imageAlt}
                          fill
                          sizes="(min-width: 1536px) 96px, 80px"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="min-w-0 py-2 pr-3">
                        <p className="font-mono-label text-[10px] uppercase tracking-normal text-[#595959] 2xl:tracking-widest">
                          ARXIV · {item.authors}
                        </p>
                        <h3 className="mt-1 text-sm font-bold leading-snug text-[#000000] transition-opacity group-hover:opacity-70">
                          {item.title} ↗
                        </h3>
                      </div>
                    </a>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-4 lg:border-l lg:border-[#D9D9D9] lg:pl-6">
            <section
              aria-labelledby="home-comunidade"
              className="overflow-hidden rounded-xl border border-[#D9D9D9]"
            >
              <h2 id="home-comunidade" className="px-3 pt-3 text-lg font-bold text-[#000000]">
                Da comunidade
              </h2>
              {discussions.length ? (
                <ul className="home-community-list mt-1">
                  {discussions.map((item) => (
                    <li key={item.articleId}>
                      <Link
                        href={`/radar/${item.articleSlug}#hub-discussao`}
                        className="home-community-link group mx-1 block rounded-xl px-2 py-2 text-[#000000] no-underline hover:no-underline"
                      >
                        <span className="block text-xs text-[#595959]">Conversa da comunidade</span>
                        <span className="mt-1 block text-sm font-bold leading-snug">
                          {item.articleTitle}
                        </span>
                        <span className="mt-1 block text-xs text-[#595959]">
                          {item.visibleCommentCount}{' '}
                          {item.visibleCommentCount === 1 ? 'comentário' : 'comentários'}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-3 py-4 text-sm text-[#595959]">
                  As conversas aparecerão aqui quando estiverem disponíveis.
                </p>
              )}
              <Link
                href="/hub"
                className="home-community-link mx-1 block rounded-xl px-2 py-2 text-sm font-bold text-[#000000] no-underline hover:no-underline"
              >
                Ver todas
              </Link>
            </section>
            <section
              aria-labelledby="home-temas"
              className="rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] p-4"
            >
              <p className={eyebrow}>Para acompanhar</p>
              <h2 id="home-temas" className="mt-1 text-base font-bold text-[#000000]">
                Assuntos em pauta
              </h2>
              <ul className="mt-2">
                {topics.map((topic) => (
                  <li key={topic.label}>
                    <Link
                      href={`/buscar?q=${encodeURIComponent(topic.query)}`}
                      className="home-community-link home-topic-link group flex min-h-[40px] items-center gap-3 rounded-xl py-2"
                    >
                      <span className="text-sm font-semibold text-[#000000] transition-opacity group-hover:opacity-70">
                        {topic.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>

        <div className="home-discovery-panel flex flex-col gap-8 pt-7">
          <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
            <section aria-labelledby="home-academy-destaque" className="pt-4">
              <p className={eyebrow}>Orbyze Academy</p>
              <h2
                id="home-academy-destaque"
                className="mt-2 max-w-[22ch] text-3xl font-bold leading-tight text-[#000000] sm:text-4xl"
              >
                Aprenda IA no seu ritmo
              </h2>
              <p className="mt-3 max-w-[45ch] text-sm leading-relaxed text-[#595959]">
                Entenda os conceitos, veja exemplos e coloque o aprendizado em prática.
              </p>
              <HomeAcademyArt />
              <Button asChild className="mt-3">
                <Link href="/academy">Explorar Academy</Link>
              </Button>
            </section>
            <section aria-labelledby="home-aprender" className="lg:pl-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className={eyebrow}>Um passo de cada vez</p>
                  <h2 id="home-aprender" className="mt-1 text-xl font-bold text-[#000000]">
                    Continue aprendendo
                  </h2>
                </div>
                <Link
                  href="/academy"
                  className="home-discovery-link inline-flex min-h-[44px] items-center text-sm font-bold text-[#000000]"
                >
                  Ver guias
                </Link>
              </div>
              <p className="mt-2 text-sm text-[#595959]">
                Guias em português, exemplos resolvidos e exercícios para praticar.
              </p>
              {guides.length ? (
                <div className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                  {guides.map((guide) => (
                    <Link
                      key={guide.id}
                      href={`/academy/${guide.slug}`}
                      className="home-discovery-link block py-2 text-[#000000]"
                    >
                      <span className={eyebrow}>
                        {guide.estimatedMinutes} MIN · {guide.level}
                      </span>
                      <span className="mt-1 block text-lg font-bold">{guide.title}</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-[#595959]">
                  Explore guias e conceitos para começar seus estudos.
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <p className="text-sm text-[#595959]">Que tal praticar?</p>
                <Button asChild>
                  <Link href="/labs/trabalho-prazo-inventado-ata">Testar agora</Link>
                </Button>
              </div>
              <Link
                href="/atlas"
                className="home-atlas-link home-discovery-link mt-4 flex min-h-[76px] items-center gap-4 py-3 text-[#000000]"
              >
                <OrbitalSymbol size={36} decorative />
                <span className="min-w-0">
                  <span className="font-mono-label block text-xs text-[#595959]">ATLAS IA</span>
                  <span className="mt-1 block text-sm font-bold">
                    Entenda como os conceitos se conectam
                  </span>
                </span>
              </Link>
              <HomeResumeBanner />
            </section>
          </div>

          <section aria-label="Áreas da Orbyze">
            <h2 className="text-xl font-bold text-[#000000]">Explore a plataforma</h2>
            <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
              {areas.map((area) => (
                <Link
                  key={area.id}
                  href={area.href}
                  className="home-discovery-link flex items-start gap-3 py-2"
                >
                  <AreaIcon area={area.id} className="mt-0.5 text-[#000000]" />
                  <div>
                    <p className="text-sm font-bold text-[#000000]">{area.fullName}</p>
                    <p className="mt-1 text-xs text-[#595959]">{area.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
          <p className="pt-2 text-xs leading-relaxed text-[#595959]">
            Fotos de arquivo:{' '}
            <a
              className="font-semibold hover:opacity-70"
              href="https://www.pexels.com/photo/computer-server-in-data-center-room-17489156/"
              target="_blank"
              rel="noopener noreferrer"
            >
              panumas nikhomkhai
            </a>
            ,{' '}
            <a
              className="font-semibold hover:opacity-70"
              href="https://www.pexels.com/photo/a-person-using-laptop-7988114/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Mikhail Nilov
            </a>
            ,{' '}
            <a
              className="font-semibold hover:opacity-70"
              href="https://www.pexels.com/photo/black-hardwares-on-data-server-room-4597280/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Brett Sayles
            </a>
            ,{' '}
            <a
              className="font-semibold hover:opacity-70"
              href="https://www.pexels.com/photo/person-using-both-computer-and-a-laptop-1181673/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Christina Morillo
            </a>{' '}
            (
            <a
              className="font-semibold hover:opacity-70"
              href="https://www.pexels.com/photo/person-using-silver-macbook-pro-1181467/"
              target="_blank"
              rel="noopener noreferrer"
            >
              outra foto
            </a>
            ) ,{' '}
            <a
              className="font-semibold hover:opacity-70"
              href="https://www.pexels.com/photo/network-servers-on-an-enclosure-6466141/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Sergei Starostin
            </a>
            ,{' '}
            <a
              className="font-semibold hover:opacity-70"
              href="https://www.pexels.com/photo/programmer-working-at-desk-18935831/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Cláudio Emanuel
            </a>
            ,{' '}
            <a
              className="font-semibold hover:opacity-70"
              href="https://www.pexels.com/photo/modern-workspace-with-coding-screens-and-keyboard-34212896/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Jakub Zerdzicki
            </a>{' '}
            e{' '}
            <a
              className="font-semibold hover:opacity-70"
              href="https://www.pexels.com/photo/software-engineers-working-on-computers-256219/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Pixabay
            </a>{' '}
            / Pexels.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
