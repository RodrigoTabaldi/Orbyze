import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GuideIndexNav } from '@/components/academy/GuideIndexNav';
import { WorkedExampleCard } from '@/components/academy/WorkedExampleCard';
import { FavoriteGuideButton } from '@/components/meu-espaco/FavoriteGuideButton';
import { AppShell } from '@/components/orbyze/AppShell';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { ProgressSummary } from '@/components/orbyze/ProgressSummary';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { fetchMyLearningProgress, fetchPublishedGuideBySlug } from '@/lib/api-client';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

interface AcademyGuidePageProps {
  params: Promise<{ slug: string }>;
}

async function getForwardedCookieHeaders(): Promise<Record<string, string>> {
  const incoming = await headers();
  const forwarded: Record<string, string> = {};
  const cookie = incoming.get('cookie');
  if (cookie) {
    forwarded.cookie = cookie;
  }
  const requestId = incoming.get('x-request-id');
  if (requestId) {
    forwarded['x-request-id'] = requestId;
  }
  return forwarded;
}

export async function generateMetadata({ params }: AcademyGuidePageProps): Promise<Metadata> {
  const { slug } = await params;
  const { result } = await fetchPublishedGuideBySlug(slug);
  if (!result.ok) {
    return {
      title: 'Guia não encontrado · Orbyze Academy',
    };
  }
  return {
    title: `${result.data.title} · Orbyze Academy`,
    description: result.data.objective,
  };
}

export default async function AcademyGuideDetailPage({ params }: AcademyGuidePageProps) {
  const [{ slug }, forwardedHeaders, profile] = await Promise.all([
    params,
    getForwardedCookieHeaders(),
    getServerCurrentProfile().catch(() => null),
  ]);

  const [guideRes, progressRes] = await Promise.all([
    fetchPublishedGuideBySlug(slug),
    fetchMyLearningProgress({ headers: forwardedHeaders }),
  ]);

  if (!guideRes.result.ok) {
    if (guideRes.result.httpStatus === 404) {
      notFound();
    }
    return (
      <AppShell sectionTitle="Academy" currentProfile={profile} currentPathOverride="/academy">
        <AsyncState
          status="error"
          errorTitle="Não foi possível carregar este guia"
          errorDescription={guideRes.result.errorMessage}
        />
      </AppShell>
    );
  }

  const guide = guideRes.result.data;
  const guideProgress = progressRes.result.ok
    ? (progressRes.result.data.guides.find((g) => g.guideSlug === guide.slug) ?? null)
    : null;

  const completedCount = guideProgress?.completedCount ?? 0;
  const totalCount = guideProgress?.totalCount ?? guide.exerciseCount;
  const completedExerciseIds = new Set(
    (guideProgress?.completedExplanations ?? []).map((e) => e.exerciseId),
  );

  const resumeHref =
    guideProgress?.nextExercise?.href ??
    (guide.exercises[0] ? `/labs/${guide.exercises[0].slug}` : `/academy/${guide.slug}/aulas/1`);

  const workedLesson = guide.lessons.find((l) => l.workedExample !== null) ?? null;
  const checklistLesson = guide.lessons.find((l) => l.kind === 'CHECKLIST') ?? null;

  return (
    <AppShell sectionTitle="Academy" currentProfile={profile} currentPathOverride="/academy">
      <div className="space-y-8">
        <nav aria-label="Voltar ao catálogo">
          <Link
            href="/academy"
            className="font-mono-label inline-flex min-h-[44px] items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#000000] underline underline-offset-4"
          >
            ← Todos os guias da Academy
          </Link>
        </nav>

        {/* Cabeçalho editorial do guia */}
        <header className="grid grid-cols-1 gap-6 border-b border-[#D9D9D9] pb-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="solid">ORBYZE ACADEMY</Badge>
              <Badge variant="outline">{guide.estimatedMinutes} MIN</Badge>
              <Badge variant="subtle">{guide.level}</Badge>
              <Badge variant="mist">REV {guide.revisionNumber}</Badge>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#000000] sm:text-5xl">
              {guide.title}
            </h1>

            <p className="orbyze-prose text-[#000000]">{guide.objective}</p>

            <dl className="grid grid-cols-1 gap-4 rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-5 sm:grid-cols-3">
              <div>
                <dt className="font-mono-label text-[11px] uppercase tracking-wider text-[#595959]">
                  Público
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#000000]">{guide.audience}</dd>
              </div>
              <div>
                <dt className="font-mono-label text-[11px] uppercase tracking-wider text-[#595959]">
                  Pré-requisito
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#000000]">{guide.prerequisite}</dd>
              </div>
              <div>
                <dt className="font-mono-label text-[11px] uppercase tracking-wider text-[#595959]">
                  Resultado observável
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#000000]">{guide.deliverable}</dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {profile ? (
                <FavoriteGuideButton
                  guideSlug={guide.slug}
                  initialFavorite={false}
                  isAuthenticated={true}
                />
              ) : null}
              {guide.concepts.length > 0 ? (
                <>
                  <span className="font-mono-label text-xs uppercase text-[#595959]">
                    Conceitos ligados no Atlas:
                  </span>
                  {guide.concepts.map((concept) => (
                    <Link
                      key={concept.slug}
                      href={`/atlas/${concept.slug}`}
                      className="inline-flex min-h-[36px] items-center rounded-full border border-[#000000] bg-[#FFFFFF] px-3.5 py-1 text-xs font-bold text-[#000000] hover:bg-[#F2F2F2]"
                    >
                      {concept.title} ↗
                    </Link>
                  ))}
                </>
              ) : null}
            </div>
          </div>

          <div className="lg:col-span-4">
            <ProgressSummary
              trackLabel={`TRILHA / ${guide.slug.toUpperCase()}`}
              title="Seu progresso"
              completed={completedCount}
              total={totalCount}
              nextPracticeTitle={
                guideProgress?.nextExercise
                  ? `Caso ${guideProgress.nextExercise.position}: ${guideProgress.nextExercise.title}`
                  : completedCount >= totalCount && totalCount > 0
                    ? 'Guia concluído'
                    : guide.exercises[0]?.title
              }
              resumeHref={resumeHref}
            />
          </div>
        </header>

        {/* Corpo em 12 colunas: índice navegável à esquerda + conteúdo e prática à direita */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <GuideIndexNav guide={guide} completedExerciseIds={completedExerciseIds} />
          </aside>

          <div className="space-y-8 lg:col-span-8">
            {/* Exemplo resolvido passo a passo */}
            {workedLesson?.workedExample ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-2xl font-bold text-[#000000]">{workedLesson.title}</h2>
                  <Link
                    href={`/academy/${guide.slug}/aulas/${workedLesson.position}`}
                    className="font-mono-label text-xs font-bold uppercase text-[#000000] underline underline-offset-4"
                  >
                    Abrir aula completa →
                  </Link>
                </div>
                <p className="orbyze-prose text-[#595959]">{workedLesson.bodyMarkdown}</p>
                <WorkedExampleCard example={workedLesson.workedExample} />
              </div>
            ) : null}

            {/* Regra para conferir a resposta */}
            {checklistLesson ? (
              <section
                aria-labelledby="regra-conferencia"
                className="rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-6 space-y-3"
              >
                <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
                  REGRA PARA CONFERIR A RESPOSTA
                </p>
                <h2 id="regra-conferencia" className="text-xl font-bold text-[#000000]">
                  {checklistLesson.title}
                </h2>
                <p className="orbyze-prose text-[#000000]">{checklistLesson.bodyMarkdown}</p>
              </section>
            ) : null}

            {/* Os dois exercícios preparados para o Labs (SEM gabarito privado!) */}
            <section aria-labelledby="exercicios-guia" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="exercicios-guia" className="text-2xl font-bold text-[#000000]">
                  Exercícios práticos no Labs
                </h2>
                <span className="font-mono-label text-xs text-[#595959]">
                  {completedCount} de {totalCount} concluídos
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {guide.exercises.map((exercise) => (
                  <article
                    key={exercise.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline">CASO 0{exercise.position}</Badge>
                        <span className="font-mono-label text-xs uppercase text-[#595959]">
                          {exercise.difficulty}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#000000]">{exercise.title}</h3>
                      {exercise.summary ? (
                        <p className="text-sm text-[#595959]">{exercise.summary}</p>
                      ) : null}
                      {exercise.sourceExcerpt ? (
                        <p className="rounded-lg border border-[#D9D9D9] bg-[#F2F2F2] p-3 text-xs text-[#000000]">
                          {exercise.sourceExcerpt}
                        </p>
                      ) : null}
                    </div>

                    <Button asChild variant="primary" size="md">
                      <Link href={`/labs/${exercise.slug}`}>
                        <span>Praticar caso {exercise.position}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    </Button>
                  </article>
                ))}
              </div>
            </section>

            {/* Revisão das explicações + sugestão de guia relacionado somente quando 2 de 2 concluídos */}
            {guideProgress &&
            guideProgress.status === 'COMPLETED' &&
            guideProgress.completedExplanations.length > 0 ? (
              <section
                aria-labelledby="revisao-conclusao"
                className="rounded-2xl border-2 border-[#000000] bg-[#FFFFFF] p-6 space-y-5"
              >
                <div>
                  <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
                    GUIA CONCLUÍDO · {completedCount} DE {totalCount}
                  </p>
                  <h2 id="revisao-conclusao" className="mt-1 text-2xl font-bold text-[#000000]">
                    Revisão das explicações
                  </h2>
                </div>

                <ul className="space-y-3">
                  {guideProgress.completedExplanations.map((item) => (
                    <li
                      key={item.exerciseId}
                      className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4"
                    >
                      <p className="font-mono-label text-xs font-bold uppercase text-[#595959]">
                        Caso 0{item.position} · {item.exerciseTitle}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[#000000]">
                        {item.explanationMarkdown}
                      </p>
                    </li>
                  ))}
                </ul>

                {guideProgress.relatedGuide ? (
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#D9D9D9] pt-4">
                    <div>
                      <p className="font-mono-label text-xs uppercase text-[#595959]">
                        PRÓXIMO GUIA SUGERIDO
                      </p>
                      <p className="text-base font-bold text-[#000000]">
                        {guideProgress.relatedGuide.title}
                      </p>
                    </div>
                    <Button asChild variant="primary" size="md">
                      <Link href={`/academy/${guideProgress.relatedGuide.slug}`}>
                        <span>Explorar próximo guia</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    </Button>
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
