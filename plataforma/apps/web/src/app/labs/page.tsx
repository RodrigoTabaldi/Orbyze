import type { PublicExerciseSummary } from '@orbyze/contracts';
import Link from 'next/link';
import { AppShell } from '@/components/orbyze/AppShell';
import { ProgressSummary } from '@/components/orbyze/ProgressSummary';
import { FEATURED_CHALLENGE_PATH, FEATURED_CHALLENGE_TITLE } from '@/lib/labs-constants';
import { getServerExercises } from '@/lib/server-labs';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

interface GroupedGuide {
  readonly guideSlug: string;
  readonly guideTitle: string;
  readonly items: PublicExerciseSummary[];
}

function groupByGuide(items: readonly PublicExerciseSummary[]): GroupedGuide[] {
  const map = new Map<string, GroupedGuide>();
  for (const item of items) {
    const slug = item.guide?.guideSlug ?? 'geral';
    const title = item.guide?.guideTitle ?? 'Outros exercícios';
    const existing = map.get(slug);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(slug, { guideSlug: slug, guideTitle: title, items: [item] });
    }
  }
  return [...map.values()];
}

export default async function LabsPage() {
  const [profile, exercisesRes] = await Promise.all([
    getServerCurrentProfile(),
    getServerExercises(),
  ]);

  const groups = groupByGuide(exercisesRes.items);

  return (
    <AppShell sectionTitle="Labs" currentProfile={profile}>
      <div className="space-y-10">
        <section
          aria-labelledby="titulo-labs"
          className="relative overflow-hidden border border-[#000000] bg-[#FFFFFF] p-6 sm:p-10"
        >
          <p className="font-mono-label text-xs font-medium uppercase tracking-widest text-[#595959]">
            ORBYZE LABS / PRÁTICA COM CORREÇÃO DETERMINÍSTICA
          </p>
          <h1
            id="titulo-labs"
            className="mt-3 max-w-3xl text-3xl font-bold leading-tight text-[#000000] sm:text-4xl"
          >
            Teste hipóteses na prática e confira cada resposta com o gabarito revisado.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#595959]">
            Todos os seis exercícios do piloto funcionam sem cadastro e sem depender de provedores
            externos de IA. Seu progresso é salvo automaticamente na sua sessão visitante.
          </p>

          <div className="mt-6 border border-[#000000] bg-[#F2F2F2] p-5">
            <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
              DESAFIO DA SEMANA · 3 MIN
            </p>
            <h2 className="mt-2 text-xl font-bold text-[#000000]">{FEATURED_CHALLENGE_TITLE}</h2>
            <p className="mt-1 text-sm text-[#595959]">
              Compare o resumo gerado por IA com a ata original e identifique se o prazo pertence à
              pessoa certa.
            </p>
            <Link
              href={FEATURED_CHALLENGE_PATH}
              className="mt-4 inline-flex min-h-[44px] items-center bg-[#000000] px-5 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424]"
            >
              Testar agora →
            </Link>
          </div>
        </section>

        {exercisesRes.error ? (
          <div role="alert" className="border-2 border-[#000000] bg-[#F2F2F2] p-6">
            <p className="font-bold text-[#000000]">Não foi possível carregar os exercícios</p>
            <p className="mt-1 text-sm text-[#595959]">{exercisesRes.error}</p>
          </div>
        ) : (
          <div className="space-y-10">
            {groups.map((group) => {
              const completedCount = group.items.filter((i) => i.completed).length;
              const nextIncomplete = group.items.find((i) => !i.completed) ?? group.items[0];
              return (
                <section
                  key={group.guideSlug}
                  aria-labelledby={`guia-${group.guideSlug}`}
                  className="space-y-5"
                >
                  <div className="flex flex-col gap-4 border-b border-[#D9D9D9] pb-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
                        TRILHA / {group.guideSlug.toUpperCase()}
                      </p>
                      <h2
                        id={`guia-${group.guideSlug}`}
                        className="mt-1 text-2xl font-bold text-[#000000]"
                      >
                        {group.guideTitle}
                      </h2>
                    </div>

                    <div className="w-full sm:w-80">
                      <ProgressSummary
                        title={`Progresso em ${group.guideTitle}`}
                        completed={completedCount}
                        total={group.items.length}
                        resumeHref={nextIncomplete ? `/labs/${nextIncomplete.slug}` : '/labs'}
                        resumeLabel={
                          completedCount === group.items.length ? 'Revisar' : 'Continuar'
                        }
                      />
                    </div>
                  </div>

                  <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={`/labs/${item.slug}`}
                          className="flex h-full flex-col justify-between border border-[#D9D9D9] bg-[#FFFFFF] p-6 transition-colors hover:border-[#000000]"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
                                CASO {item.guide?.position ?? '-'} · {item.difficulty.toUpperCase()}
                              </span>
                              <span
                                className={`font-mono-label border px-2 py-0.5 text-xs font-medium ${
                                  item.completed
                                    ? 'border-[#000000] bg-[#000000] text-[#FFFFFF]'
                                    : 'border-[#D9D9D9] bg-[#F2F2F2] text-[#595959]'
                                }`}
                              >
                                {item.completed ? 'Concluído' : 'Pendente'}
                              </span>
                            </div>

                            <h3 className="mt-3 text-xl font-bold text-[#000000]">{item.title}</h3>
                            {item.summary ? (
                              <p className="mt-2 text-sm leading-relaxed text-[#595959]">
                                {item.summary}
                              </p>
                            ) : null}
                          </div>

                          <span className="mt-5 inline-block text-sm font-bold text-[#000000] underline underline-offset-4">
                            {item.completed ? 'Praticar novamente' : 'Abrir exercício'} →
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
