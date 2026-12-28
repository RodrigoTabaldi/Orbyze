import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppShell } from '@/components/orbyze/AppShell';
import { AreaIcon } from '@/components/orbyze/AreaIcon';
import { formatUtcDatePtBr } from '@/components/orbyze/ArticleCard';
import { RadarCommentsSection } from '@/components/hub/RadarCommentsSection';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  fetchArticleComments,
  fetchCommentById,
  fetchPublishedArticleBySlug,
} from '@/lib/api-client';
import { ARTICLE_TYPE_LABELS, buildCanonicalUrl } from '@/lib/radar-helpers';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

interface RadarArticlePageProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: RadarArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const { result } = await fetchPublishedArticleBySlug(slug);

  if (!result.ok) {
    return {
      title: 'Publicação não encontrada — Orbyze Radar',
      description: 'A publicação solicitada não está disponível no Orbyze Radar.',
      robots: { index: false, follow: false },
    };
  }

  const article = result.data;
  const canonicalUrl = buildCanonicalUrl(`/radar/${article.slug}`);
  const description = article.summary ?? article.twoSentenceSynthesis;

  return {
    title: `${article.title} — Orbyze Radar`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: article.title,
      description,
      url: canonicalUrl,
      type: 'article',
      locale: 'pt_BR',
      publishedTime: article.publishedAt,
      ...(article.reviewedAt ? { modifiedTime: article.reviewedAt } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description,
    },
  };
}

export default async function RadarArticlePage({ params, searchParams }: RadarArticlePageProps) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const highlightedCommentId =
    typeof sp.comment === 'string' && sp.comment.trim() ? sp.comment.trim() : null;

  const [currentProfile, articleResponse, commentsResponse, highlightedResponse] =
    await Promise.all([
      getServerCurrentProfile().catch(() => null),
      fetchPublishedArticleBySlug(slug),
      fetchArticleComments(slug, { limit: 20 }),
      highlightedCommentId ? fetchCommentById(highlightedCommentId) : Promise.resolve(null),
    ]);

  if (!articleResponse.result.ok) {
    if (articleResponse.result.httpStatus === 404) {
      notFound();
    }
    return (
      <AppShell sectionTitle="Radar" currentProfile={currentProfile} currentPathOverride="/radar">
        <div className="mx-auto max-w-[760px]">
          <Alert
            tone="error"
            title="Não foi possível carregar este artigo agora"
            description={articleResponse.result.errorMessage}
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/radar">Voltar ao Radar</Link>
              </Button>
            }
          />
        </div>
      </AppShell>
    );
  }

  const article = articleResponse.result.data;
  const primarySource = article.sources[0] ?? null;

  const baseThreads = commentsResponse.result.ok ? commentsResponse.result.data.threads : [];
  const highlightedThread =
    highlightedResponse &&
    highlightedResponse.result.ok &&
    highlightedResponse.result.data.thread.articleId === article.id
      ? highlightedResponse.result.data.thread
      : null;
  const initialThreads =
    highlightedThread && !baseThreads.some((t) => t.id === highlightedThread.id)
      ? [highlightedThread, ...baseThreads]
      : baseThreads;
  const initialVisibleCount = commentsResponse.result.ok
    ? commentsResponse.result.data.visibleCount
    : 0;
  const initialNextCursor = commentsResponse.result.ok
    ? commentsResponse.result.data.nextCursor
    : null;
  const initialCommentsError =
    commentsResponse.result.ok || commentsResponse.result.httpStatus === 404
      ? null
      : commentsResponse.result.errorMessage;

  return (
    <AppShell sectionTitle="Radar" currentProfile={currentProfile} currentPathOverride="/radar">
      <article className="mx-auto max-w-[820px] space-y-10">
        {/* Trilha de retorno */}
        <nav aria-label="Navegação de retorno">
          <Link
            href="/radar"
            className="font-mono-label inline-flex min-h-[44px] items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#000000] underline underline-offset-4"
          >
            ← Voltar para o Orbyze Radar
          </Link>
        </nav>

        {/* Cabeçalho do artigo (título, síntese em 2 frases, fonte e tempo antes do corpo) */}
        <header className="space-y-5 border-b border-[#D9D9D9] pb-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="solid">{ARTICLE_TYPE_LABELS[article.type]}</Badge>
            {article.topic ? <Badge variant="outline">{article.topic}</Badge> : null}
            {article.isFictional ? <Badge variant="mist">Exemplo de teste</Badge> : null}
          </div>

          <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#000000] sm:text-5xl">
            {article.title}
          </h1>

          <p className="orbyze-prose text-[#000000]">{article.twoSentenceSynthesis}</p>

          <dl className="grid grid-cols-1 gap-4 rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-5 sm:grid-cols-2">
            <div>
              <dt className="font-mono-label text-[11px] uppercase tracking-wider text-[#595959]">
                Autoria e tempo de leitura
              </dt>
              <dd className="mt-1 text-sm font-bold text-[#000000]">
                {article.authorName} · {article.readingMinutes ?? 1} min de leitura
              </dd>
            </div>

            <div>
              <dt className="font-mono-label text-[11px] uppercase tracking-wider text-[#595959]">
                Datas (UTC)
              </dt>
              <dd className="mt-1 space-y-0.5 font-mono-label text-xs text-[#000000]">
                {article.type === 'news' && article.eventDate ? (
                  <div>
                    Fato:{' '}
                    <time dateTime={article.eventDate}>{formatUtcDatePtBr(article.eventDate)}</time>
                  </div>
                ) : null}
                <div>
                  Publicado:{' '}
                  <time dateTime={article.publishedAt}>
                    {formatUtcDatePtBr(article.publishedAt)}
                  </time>
                </div>
                {article.reviewedAt ? (
                  <div data-testid="article-reviewed-at">
                    Revisado:{' '}
                    <time dateTime={article.reviewedAt}>
                      {formatUtcDatePtBr(article.reviewedAt)}
                    </time>
                  </div>
                ) : null}
              </dd>
            </div>

            {primarySource ? (
              <div className="sm:col-span-2 border-t border-[#D9D9D9] pt-3">
                <dt className="font-mono-label text-[11px] uppercase tracking-wider text-[#595959]">
                  Fonte primária principal
                </dt>
                <dd className="mt-1 text-sm">
                  <a
                    href={primarySource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#000000] underline underline-offset-4 hover:text-[#242424]"
                  >
                    {primarySource.label} ↗
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
        </header>

        {/* Corpo editorial estruturado: contexto, mudança, efeito prático, limites e teste sugerido */}
        <div className="space-y-8">
          <section aria-labelledby="sec-contexto" className="space-y-3">
            <h2 id="sec-contexto" className="text-2xl font-bold text-[#000000]">
              Contexto
            </h2>
            <p className="orbyze-prose text-[#000000]">{article.sections.context}</p>
          </section>

          {article.sections.change ? (
            <section aria-labelledby="sec-mudanca" className="space-y-3">
              <h2 id="sec-mudanca" className="text-2xl font-bold text-[#000000]">
                O que mudou
              </h2>
              <p className="orbyze-prose text-[#000000]">{article.sections.change}</p>
              {article.sources.length > 0 ? (
                <div className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4">
                  <p className="font-mono-label text-xs font-medium uppercase tracking-wider text-[#595959]">
                    Evidências citadas nesta seção
                  </p>
                  <ul className="mt-2 space-y-2 text-sm">
                    {article.sources.map((src) => (
                      <li key={src.url} className="leading-relaxed text-[#000000]">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold underline underline-offset-4"
                        >
                          {src.label} ↗
                        </a>
                        {src.claim ? <span className="text-[#595959]"> — {src.claim}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          ) : null}

          {article.sections.practicalEffect ? (
            <section aria-labelledby="sec-efeito" className="space-y-3">
              <h2 id="sec-efeito" className="text-2xl font-bold text-[#000000]">
                Efeito prático
              </h2>
              <p className="orbyze-prose text-[#000000]">{article.sections.practicalEffect}</p>
            </section>
          ) : null}

          {article.sections.limits ? (
            <section
              aria-labelledby="sec-limites"
              className="rounded-2xl border border-[#000000] bg-[#FFFFFF] p-6 space-y-3"
            >
              <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
                CONFERÊNCIA CRÍTICA
              </p>
              <h2 id="sec-limites" className="text-2xl font-bold text-[#000000]">
                Limites concretos
              </h2>
              <p className="orbyze-prose text-[#000000]">{article.sections.limits}</p>
            </section>
          ) : null}

          {article.sections.suggestedTest ? (
            <section
              aria-labelledby="sec-teste"
              className="rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-6 space-y-3"
            >
              <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
                APLICAÇÃO IMEDIATA
              </p>
              <h2 id="sec-teste" className="text-2xl font-bold text-[#000000]">
                Teste sugerido
              </h2>
              <p className="orbyze-prose text-[#000000]">{article.sections.suggestedTest}</p>
            </section>
          ) : null}
        </div>

        {/* Bloco completo de fontes verificadas */}
        {article.sources.length > 0 ? (
          <section
            aria-labelledby="sec-fontes"
            className="border-t border-[#D9D9D9] pt-8 space-y-4"
          >
            <h2 id="sec-fontes" className="text-xl font-bold text-[#000000]">
              Fontes e referências verificadas
            </h2>
            <ul className="space-y-3">
              {article.sources.map((source) => (
                <li
                  key={source.url}
                  className="rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] p-4"
                >
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base font-bold text-[#000000] underline underline-offset-4"
                  >
                    {source.label} ↗
                  </a>
                  {source.claim ? (
                    <p className="mt-1 text-sm text-[#595959]">{source.claim}</p>
                  ) : null}
                  <p className="mt-2 font-mono-label text-xs text-[#595959]">
                    {source.publishedAt
                      ? `Fonte publicada em ${formatUtcDatePtBr(source.publishedAt)}`
                      : 'Documentação oficial contínua'}
                    {source.accessedAt
                      ? ` · Verificada em ${formatUtcDatePtBr(source.accessedAt)}`
                      : ''}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Blocos relacionados (Atlas e Academy) — exibidos apenas quando o destino estiver publicado */}
        {article.concept || article.guide ? (
          <section
            aria-labelledby="sec-relacionados"
            className="border-t border-[#D9D9D9] pt-8 space-y-4"
          >
            <h2 id="sec-relacionados" className="text-xl font-bold text-[#000000]">
              Continue a jornada na Orbyze
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {article.concept ? (
                <Card surface="mist" data-testid="related-concept-card">
                  <CardHeader>
                    <div className="flex items-center gap-2 font-mono-label text-xs uppercase text-[#595959]">
                      <AreaIcon area="atlas" className="h-4 w-4 text-[#000000]" />
                      <span>Orbyze Atlas · Conceito</span>
                    </div>
                    <CardTitle>{article.concept.title}</CardTitle>
                    {article.concept.summary ? (
                      <CardDescription>{article.concept.summary}</CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent>
                    <Link
                      href={`/atlas/${article.concept.slug}`}
                      className="inline-flex items-center gap-1 text-sm font-medium text-[#000000] underline decoration-[#595959] underline-offset-4 hover:decoration-[#000000]"
                    >
                      Explorar conceito no Atlas
                      <span aria-hidden="true">→</span>
                    </Link>
                  </CardContent>
                </Card>
              ) : null}

              {article.guide ? (
                <Card surface="mist" data-testid="related-guide-card">
                  <CardHeader>
                    <div className="flex items-center gap-2 font-mono-label text-xs uppercase text-[#595959]">
                      <AreaIcon area="academy" className="h-4 w-4 text-[#000000]" />
                      <span>Orbyze Academy · Guia</span>
                    </div>
                    <CardTitle>{article.guide.title}</CardTitle>
                    {article.guide.summary ? (
                      <CardDescription>{article.guide.summary}</CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent>
                    <Link
                      href={`/academy/${article.guide.slug}`}
                      className="inline-flex items-center gap-1 text-sm font-medium text-[#000000] underline decoration-[#595959] underline-offset-4 hover:decoration-[#000000]"
                    >
                      Abrir guia na Academy
                      <span aria-hidden="true">→</span>
                    </Link>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* Âncora do Orbyze Hub + única ação principal ligada ao exercício */}
        <section
          id="hub-discussao"
          aria-labelledby="sec-hub-anchor"
          className="rounded-2xl border-2 border-[#000000] bg-[#FFFFFF] p-6 sm:p-8 space-y-6"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2 font-mono-label text-xs uppercase tracking-wider text-[#595959]">
              <AreaIcon area="hub" className="h-4 w-4 text-[#000000]" />
              <span>ORBYZE HUB · DISCUSSÃO DO ARTIGO</span>
            </div>
            <h2 id="sec-hub-anchor" className="text-2xl font-bold text-[#000000]">
              {article.discussionPrompt}
            </h2>
            <div>
              <Button asChild variant="primary" size="lg">
                <Link href={article.primaryAction.href}>
                  <span>{article.primaryAction.label}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </Button>
            </div>
          </div>

          <div className="border-t border-[#D9D9D9] pt-6">
            <RadarCommentsSection
              articleId={article.id}
              articleSlug={article.slug}
              currentProfile={currentProfile}
              initialThreads={initialThreads}
              initialVisibleCount={initialVisibleCount}
              initialNextCursor={initialNextCursor}
              highlightedCommentId={highlightedCommentId}
              initialError={initialCommentsError}
            />
          </div>
        </section>
      </article>
    </AppShell>
  );
}
