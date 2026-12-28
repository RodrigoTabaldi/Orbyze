import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fetchApiLiveStatus, fetchApiReadyStatus, fetchPublishedArticles } from '@/lib/api-client';

export const dynamic = 'force-dynamic';

export default async function DevDiagnosticoPage() {
  const allowed =
    process.env.NODE_ENV !== 'production' || process.env.ORBYZE_SHOW_DEV_DIAGNOSTICS === 'true';

  if (!allowed) {
    notFound();
  }

  const [{ targetUrl, result: live }, { result: ready }, { result: articles }] = await Promise.all([
    fetchApiLiveStatus(),
    fetchApiReadyStatus(),
    fetchPublishedArticles({ limit: 12 }),
  ]);

  const isLiveOk = live.reachable && live.httpStatus === 200 && live.data?.status === 'ok';
  const readyLabel =
    ready.data?.status === 'ok'
      ? 'PRONTO · DB UP · FILA UP'
      : ready.data?.status === 'degraded'
        ? 'DEGRADADO · DB UP · FILA DOWN'
        : ready.data?.status === 'unavailable'
          ? 'INDISPONÍVEL · DB DOWN'
          : 'SEM RESPOSTA';

  return (
    <main className="mx-auto max-w-[960px] px-4 py-12 sm:px-6">
      <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-4">
        <p className="font-mono-label text-xs uppercase tracking-widest text-[#595959]">
          ORBYZE / DIAGNÓSTICO DE DESENVOLVIMENTO
        </p>
        <Link
          href="/"
          className="font-mono-label text-xs font-medium text-[#000000] underline underline-offset-4"
        >
          Voltar para Início
        </Link>
      </div>

      <h1 className="mt-8 text-3xl font-bold text-[#000000]">Estado de conexão com a API</h1>
      <p className="mt-2 text-base text-[#595959]">
        Esta tela consulta a API NestJS durante a requisição usando a URL interna configurada em{' '}
        <code className="font-mono-label bg-[#F2F2F2] px-1.5 py-0.5 text-sm text-[#000000]">
          API_INTERNAL_URL
        </code>
        . Nenhuma chamada de rede ocorre durante a compilação do site.
      </p>

      <section
        aria-label="Resultado da verificação da API"
        className="mt-8 border border-[#000000] bg-[#F2F2F2] p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono-label text-xs uppercase text-[#595959]">SERVIÇO VERIFICADO</p>
            <p className="mt-1 text-xl font-bold text-[#000000]">
              Orbyze API ({live.data?.service ?? 'api'})
            </p>
          </div>
          <span
            className={
              isLiveOk
                ? 'font-mono-label bg-[#000000] px-3 py-1 text-xs font-medium uppercase text-[#FFFFFF]'
                : 'font-mono-label border border-[#000000] bg-[#FFFFFF] px-3 py-1 text-xs font-medium uppercase text-[#000000]'
            }
          >
            {isLiveOk ? 'CONECTADO · 200 OK' : 'INDISPONÍVEL'}
          </span>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[#D9D9D9] pt-4 sm:grid-cols-2">
          <div>
            <dt className="font-mono-label text-xs uppercase text-[#595959]">URL INTERNA (LIVE)</dt>
            <dd className="font-mono-label mt-1 text-sm text-[#000000]">{targetUrl}/health/live</dd>
          </div>
          <div>
            <dt className="font-mono-label text-xs uppercase text-[#595959]">RESPOSTA LIVE</dt>
            <dd className="font-mono-label mt-1 text-sm text-[#000000]">
              {live.httpStatus ?? 'sem resposta'} · {live.data ? JSON.stringify(live.data) : '—'}
            </dd>
          </div>
          <div>
            <dt className="font-mono-label text-xs uppercase text-[#595959]">PRONTIDÃO (READY)</dt>
            <dd className="font-mono-label mt-1 text-sm text-[#000000]">{readyLabel}</dd>
          </div>
          <div>
            <dt className="font-mono-label text-xs uppercase text-[#595959]">RESPOSTA READY</dt>
            <dd className="font-mono-label mt-1 text-sm text-[#000000]">
              {ready.httpStatus ?? 'sem resposta'} · {ready.data ? JSON.stringify(ready.data) : '—'}
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-label="Listagem tipada de artigos do Radar"
        className="mt-8 border border-[#000000] bg-[#FFFFFF] p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9D9D9] pb-4">
          <div>
            <p className="font-mono-label text-xs uppercase text-[#595959]">
              CONTRATO OPENAPI · GET /API/V1/ARTICLES
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#000000]">
              Artigos publicados (cliente tipado @orbyze/contracts)
            </h2>
          </div>
          <span className="font-mono-label text-xs text-[#595959]">
            {articles.ok
              ? `${articles.data.items.length} item(ns) · requestId ${articles.requestId ?? '—'}`
              : `ERRO · ${articles.httpStatus ?? 'sem resposta'}`}
          </span>
        </div>

        {articles.ok ? (
          articles.data.items.length > 0 ? (
            <ul className="mt-4 divide-y divide-[#D9D9D9]">
              {articles.data.items.map((article) => (
                <li key={article.id} className="py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono-label bg-[#F2F2F2] px-2 py-0.5 text-xs uppercase text-[#000000]">
                      {article.topic ?? 'geral'}
                    </span>
                    {article.readingMinutes !== null && (
                      <span className="font-mono-label text-xs text-[#595959]">
                        {article.readingMinutes} MIN
                      </span>
                    )}
                    <time
                      dateTime={article.publishedAt}
                      className="font-mono-label text-xs text-[#595959]"
                    >
                      {article.publishedAt}
                    </time>
                  </div>
                  <p className="mt-2 text-lg font-bold text-[#000000]">{article.title}</p>
                  {article.summary && (
                    <p className="mt-1 text-sm text-[#595959]">{article.summary}</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-[#595959]">Nenhum artigo publicado encontrado.</p>
          )
        ) : (
          <p className="mt-4 text-sm text-[#000000]">
            Falha ao consultar artigos: {articles.errorMessage}
          </p>
        )}
      </section>
    </main>
  );
}
