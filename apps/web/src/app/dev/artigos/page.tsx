import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fetchPublishedArticles } from '@/lib/api-client';

export const dynamic = 'force-dynamic';

interface DevArtigosPageProps {
  searchParams: Promise<{
    limit?: string;
    topic?: string;
    cursor?: string;
  }>;
}

export default async function DevArtigosPage({ searchParams }: DevArtigosPageProps) {
  const allowed =
    process.env.NODE_ENV !== 'production' || process.env.ORBYZE_SHOW_DEV_DIAGNOSTICS === 'true';

  if (!allowed) {
    notFound();
  }

  const params = await searchParams;
  const parsedLimit = params.limit ? Number.parseInt(params.limit, 10) : 2;
  const limit = Number.isNaN(parsedLimit) ? 2 : parsedLimit;
  const topic = params.topic?.trim() || undefined;
  const cursor = params.cursor?.trim() || undefined;

  const { result: response } = await fetchPublishedArticles({ limit, topic, cursor });

  const buildHref = (next: { limit?: number; topic?: string; cursor?: string }) => {
    const qs = new URLSearchParams();
    if (next.limit !== undefined) qs.set('limit', String(next.limit));
    if (next.topic) qs.set('topic', next.topic);
    if (next.cursor) qs.set('cursor', next.cursor);
    const queryStr = qs.toString();
    return `/dev/artigos${queryStr ? `?${queryStr}` : ''}`;
  };

  return (
    <main className="mx-auto max-w-[960px] px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D9D9D9] pb-4">
        <p className="font-mono-label text-xs uppercase tracking-widest text-[#595959]">
          ORBYZE / DEV · CLIENTE OPENAPI GERADO
        </p>
        <div className="flex items-center gap-4">
          <Link
            href="/dev/diagnostico"
            className="font-mono-label text-xs font-medium text-[#000000] underline underline-offset-4"
          >
            Diagnóstico
          </Link>
          <Link
            href="/"
            className="font-mono-label text-xs font-medium text-[#000000] underline underline-offset-4"
          >
            Início
          </Link>
        </div>
      </div>

      <h1 className="mt-8 text-3xl font-bold text-[#000000]">
        Artigos publicados via contrato tipado
      </h1>
      <p className="mt-2 text-base text-[#595959]">
        Esta tela consome{' '}
        <code className="font-mono-label bg-[#F2F2F2] px-1">GET /api/v1/articles</code>{' '}
        exclusivamente pelo cliente gerado em{' '}
        <code className="font-mono-label bg-[#F2F2F2] px-1">@orbyze/contracts</code>, sem duplicar
        interfaces manualmente no React.
      </p>

      <nav aria-label="Filtros de tema" className="mt-6 flex flex-wrap gap-2">
        {[
          { label: 'Todos', value: undefined },
          { label: 'trabalho', value: 'trabalho' },
          { label: 'estudos', value: 'estudos' },
          { label: 'desenvolvimento', value: 'desenvolvimento' },
        ].map((item) => {
          const active = topic === item.value;
          return (
            <Link
              key={item.label}
              href={buildHref({ limit, topic: item.value })}
              className={
                active
                  ? 'font-mono-label bg-[#000000] px-3 py-1.5 text-xs uppercase text-[#FFFFFF]'
                  : 'font-mono-label border border-[#000000] px-3 py-1.5 text-xs uppercase text-[#000000]'
              }
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {!response.ok ? (
        <section role="alert" className="mt-8 border border-[#000000] bg-[#F2F2F2] p-6">
          <p className="font-mono-label text-xs uppercase text-[#595959]">
            ERRO · {response.error?.code ?? response.httpStatus ?? 'NETWORK'}
          </p>
          <p className="mt-2 text-base font-bold text-[#000000]">{response.errorMessage}</p>
          {response.requestId ? (
            <p className="font-mono-label mt-2 text-xs text-[#595959]">
              requestId: {response.requestId}
            </p>
          ) : null}
        </section>
      ) : (
        <section className="mt-8">
          {response.data.items.length === 0 ? (
            <p className="border border-[#D9D9D9] bg-[#F2F2F2] p-6 text-sm text-[#595959]">
              Nenhum artigo publicado encontrado para o filtro atual.
            </p>
          ) : (
            <ul className="space-y-4">
              {response.data.items.map((article) => (
                <li key={article.id} className="border border-[#D9D9D9] bg-[#FFFFFF] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-label text-xs uppercase text-[#595959]">
                      {article.topic ?? 'geral'} · {article.publishedAt}
                    </span>
                    <span className="font-mono-label text-xs text-[#595959]">{article.id}</span>
                  </div>
                  <h2 className="mt-2 text-xl font-bold text-[#000000]">{article.title}</h2>
                  {article.summary ? (
                    <p className="mt-2 text-sm leading-relaxed text-[#595959]">{article.summary}</p>
                  ) : null}
                  <p className="font-mono-label mt-3 text-xs text-[#595959]">
                    slug: {article.slug} · leitura:{' '}
                    {article.readingMinutes !== null ? `${article.readingMinutes} min` : '—'}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-[#D9D9D9] pt-4">
            <Link
              href={buildHref({ limit, topic })}
              className="font-mono-label text-xs text-[#000000] underline underline-offset-4"
            >
              Voltar à primeira página
            </Link>
            {response.data.nextCursor ? (
              <Link
                href={buildHref({ limit, topic, cursor: response.data.nextCursor })}
                className="font-mono-label bg-[#000000] px-4 py-2 text-xs font-medium uppercase text-[#FFFFFF]"
              >
                Próxima página
              </Link>
            ) : (
              <span className="font-mono-label text-xs text-[#595959]">Fim da lista</span>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
