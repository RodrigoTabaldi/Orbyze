import Link from 'next/link';
import type { ConceptDetailResponse } from '@orbyze/contracts';
import { Badge } from '@/components/ui/badge';
import { ConceptLevelTabs } from './ConceptLevelTabs';

export interface ConceptDetailPanelProps {
  detail: ConceptDetailResponse;
}

export function ConceptDetailPanel({ detail }: ConceptDetailPanelProps) {
  return (
    <article
      aria-labelledby="atlas-conceito-titulo"
      className="rounded-xl border border-[#000000] bg-[#FFFFFF] p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="solid">ORBYZE ATLAS</Badge>
          {detail.topic ? <Badge variant="outline">{detail.topic}</Badge> : null}
        </div>
        <span className="font-mono-label text-xs text-[#595959]">Versão {detail.graphVersion}</span>
      </div>

      <h2 id="atlas-conceito-titulo" className="mt-4 text-2xl font-bold text-[#000000] sm:text-3xl">
        {detail.title}
      </h2>
      <p className="mt-2 text-base leading-relaxed text-[#242424]">{detail.summary}</p>

      {/* Explicação em níveis (iniciante, profissional, desenvolvedor) */}
      <div className="mt-6">
        <ConceptLevelTabs definitions={detail.definitionsByLevel} />
      </div>

      {/* Exemplo aplicado e limitação */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section className="rounded-lg border border-[#D9D9D9] bg-[#F2F2F2] p-4">
          <h3 className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
            Exemplo aplicado
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#242424]">{detail.example}</p>
        </section>

        <section className="rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] p-4">
          <h3 className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
            Limitação importante
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#242424]">{detail.limits}</p>
        </section>
      </div>

      {/* Bloco especial de Contexto: "Entender o que o modelo recebeu" */}
      {detail.contextInspector ? (
        <section
          aria-labelledby="context-inspector-heading"
          className="mt-6 rounded-xl border-2 border-[#000000] bg-[#F2F2F2] p-5"
        >
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
            INSPEÇÃO DE CONTEXTO
          </p>
          <h3 id="context-inspector-heading" className="mt-1 text-lg font-bold text-[#000000]">
            {detail.contextInspector.heading}
          </h3>
          <div className="mt-3 space-y-3 text-sm text-[#242424]">
            <div className="rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] p-3">
              <p className="font-mono-label text-xs font-bold uppercase text-[#595959]">
                {detail.contextInspector.sourceTitle}
              </p>
              <p className="mt-1 font-medium text-[#000000]">
                {detail.contextInspector.sourceExcerpt}
              </p>
            </div>
            <div className="rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] p-3">
              <p className="font-mono-label text-xs font-bold uppercase text-[#595959]">
                Pergunta que a fonte não permite responder
              </p>
              <p className="mt-1 font-bold text-[#000000]">
                {detail.contextInspector.unanswerableQuestion}
              </p>
              <p className="mt-1.5 text-[#595959]">{detail.contextInspector.expectedBehavior}</p>
            </div>
          </div>
        </section>
      ) : null}

      {/* Percurso RAG: Documentos -> Pergunta -> Busca de trechos -> Resposta com fonte */}
      <section
        aria-labelledby="rag-pipeline-heading"
        className="mt-6 border-t border-[#D9D9D9] pt-6"
      >
        <h3 id="rag-pipeline-heading" className="text-base font-bold text-[#000000]">
          Como documentos e pergunta levam à resposta com fonte
        </h3>
        <ol className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {detail.ragPipeline.map((step) => (
            <li key={step.step} className="rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] p-3.5">
              <span className="font-mono-label text-xs font-bold uppercase text-[#595959]">
                0{step.step} · {step.title}
              </span>
              <p className="mt-1 text-sm font-bold text-[#000000]">{step.question}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#595959]">{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Termos alternativos (sinônimos) */}
      {detail.aliases.length > 0 ? (
        <div className="mt-6 border-t border-[#D9D9D9] pt-4">
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
            Termos alternativos
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {detail.aliases.map((alias) => (
              <li key={alias}>
                <Badge variant="neutral">{alias}</Badge>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Vínculos no grafo (pré-requisitos, dependentes e relacionados) */}
      <section aria-labelledby="vinculos-heading" className="mt-6 border-t border-[#D9D9D9] pt-6">
        <h3 id="vinculos-heading" className="text-base font-bold text-[#000000]">
          Conexões deste conceito
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="font-mono-label text-xs font-bold uppercase text-[#595959]">
              Pré-requisitos ({detail.prerequisites.length})
            </p>
            {detail.prerequisites.length === 0 ? (
              <p className="mt-1 text-xs text-[#595959]">Conceito de base.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {detail.prerequisites.map((link) => (
                  <li key={link.id}>
                    <Link
                      href={`/atlas/${link.slug}`}
                      className="inline-flex min-h-[36px] items-center text-sm font-bold text-[#000000] underline underline-offset-4 hover:text-[#595959]"
                    >
                      ← {link.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="font-mono-label text-xs font-bold uppercase text-[#595959]">
              Desbloqueia ({detail.dependents.length})
            </p>
            {detail.dependents.length === 0 ? (
              <p className="mt-1 text-xs text-[#595959]">Nenhum dependente direto.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {detail.dependents.map((link) => (
                  <li key={link.id}>
                    <Link
                      href={`/atlas/${link.slug}`}
                      className="inline-flex min-h-[36px] items-center text-sm font-bold text-[#000000] underline underline-offset-4 hover:text-[#595959]"
                    >
                      {link.title} →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="font-mono-label text-xs font-bold uppercase text-[#595959]">
              Relacionados ({detail.related.length})
            </p>
            {detail.related.length === 0 ? (
              <p className="mt-1 text-xs text-[#595959]">Sem associações complementares.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {detail.related.map((link) => (
                  <li key={link.id}>
                    <Link
                      href={`/atlas/${link.slug}`}
                      className="inline-flex min-h-[36px] items-center text-sm font-bold text-[#000000] underline underline-offset-4 hover:text-[#595959]"
                    >
                      ↔ {link.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Leituras do Radar e ação principal para a Academy */}
      <div className="mt-6 flex flex-col gap-4 border-t border-[#D9D9D9] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {detail.relatedArticles.length > 0 ? (
            <div>
              <p className="font-mono-label text-xs font-bold uppercase text-[#595959]">
                Leituras ligadas no Radar
              </p>
              <ul className="mt-1.5 space-y-1">
                {detail.relatedArticles.map((art) => (
                  <li key={art.slug}>
                    <Link
                      href={art.href}
                      className="text-sm font-medium text-[#000000] underline underline-offset-4"
                    >
                      {art.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-xs text-[#595959]">
              Continue explorando os conceitos conectados ou avance para a prática guiada.
            </p>
          )}
        </div>

        {detail.nextGuide && detail.nextGuide.published ? (
          <Link
            href={detail.nextGuide.href}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#000000] px-6 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424]"
          >
            <span>Praticar na Academy</span>
            <span aria-hidden="true">→</span>
          </Link>
        ) : null}
      </div>
    </article>
  );
}
