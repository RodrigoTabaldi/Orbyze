import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GuideIndexNav } from '@/components/academy/GuideIndexNav';
import { WorkedExampleCard } from '@/components/academy/WorkedExampleCard';
import { AppShell } from '@/components/orbyze/AppShell';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { fetchMyLearningProgress, fetchPublishedGuideBySlug } from '@/lib/api-client';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

interface AcademyLessonPageProps {
  params: Promise<{ slug: string; position: string }>;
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

export async function generateMetadata({ params }: AcademyLessonPageProps): Promise<Metadata> {
  const { slug, position } = await params;
  const { result } = await fetchPublishedGuideBySlug(slug);
  if (!result.ok) {
    return { title: 'Aula não encontrada · Orbyze Academy' };
  }
  const posNum = Number.parseInt(position, 10);
  const lesson = result.data.lessons.find((l) => l.position === posNum);
  if (!lesson) {
    return { title: 'Aula não encontrada · Orbyze Academy' };
  }
  return {
    title: `${lesson.title} · ${result.data.title} · Orbyze Academy`,
    description: result.data.objective,
  };
}

export default async function AcademyLessonPage({ params }: AcademyLessonPageProps) {
  const [{ slug, position }, forwardedHeaders, profile] = await Promise.all([
    params,
    getForwardedCookieHeaders(),
    getServerCurrentProfile().catch(() => null),
  ]);

  const posNum = Number.parseInt(position, 10);
  if (!Number.isFinite(posNum) || posNum < 1) {
    notFound();
  }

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
          errorTitle="Não foi possível carregar esta aula"
          errorDescription={guideRes.result.errorMessage}
        />
      </AppShell>
    );
  }

  const guide = guideRes.result.data;
  const lessonIndex = guide.lessons.findIndex((l) => l.position === posNum);
  if (lessonIndex === -1) {
    notFound();
  }

  const lesson = guide.lessons[lessonIndex]!;
  const prevLesson = lessonIndex > 0 ? guide.lessons[lessonIndex - 1]! : null;
  const nextLesson =
    lessonIndex < guide.lessons.length - 1 ? guide.lessons[lessonIndex + 1]! : null;

  const targetExercise = lesson.destinationExerciseSlug
    ? (guide.exercises.find((e) => e.slug === lesson.destinationExerciseSlug) ?? null)
    : null;

  const guideProgress = progressRes.result.ok
    ? (progressRes.result.data.guides.find((g) => g.guideSlug === guide.slug) ?? null)
    : null;

  const completedExerciseIds = new Set(
    (guideProgress?.completedExplanations ?? []).map((e) => e.exerciseId),
  );

  return (
    <AppShell sectionTitle="Academy" currentProfile={profile} currentPathOverride="/academy">
      <div className="space-y-8">
        <nav aria-label="Navegação da aula" className="flex flex-wrap items-center gap-4">
          <Link
            href={`/academy/${guide.slug}`}
            className="font-mono-label inline-flex min-h-[44px] items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#000000] underline underline-offset-4"
          >
            ← Voltar ao guia {guide.title}
          </Link>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <GuideIndexNav
              guide={guide}
              activeLessonPosition={lesson.position}
              completedExerciseIds={completedExerciseIds}
            />
          </aside>

          <article className="space-y-8 lg:col-span-8">
            <header className="space-y-3 border-b border-[#D9D9D9] pb-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="solid">
                  AULA 0{lesson.position} DE 0{guide.lessons.length}
                </Badge>
                <Badge variant="outline">{guide.title}</Badge>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-[#000000] sm:text-4xl">
                {lesson.title}
              </h1>
            </header>

            <p className="orbyze-prose text-[#000000]">{lesson.bodyMarkdown}</p>

            {lesson.workedExample ? <WorkedExampleCard example={lesson.workedExample} /> : null}

            {targetExercise ? (
              <section className="rounded-2xl border-2 border-[#000000] bg-[#F2F2F2] p-6 space-y-4">
                <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
                  PRÁTICA PREPARADA PARA O LABS · CASO 0{targetExercise.position}
                </p>
                <h2 className="text-xl font-bold text-[#000000]">{targetExercise.title}</h2>
                {targetExercise.sourceExcerpt ? (
                  <p className="rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] p-4 text-sm text-[#000000]">
                    {targetExercise.sourceExcerpt}
                  </p>
                ) : null}
                <Button asChild variant="primary" size="lg">
                  <Link href={`/labs/${targetExercise.slug}`}>
                    <span>Avançar para a prática no Labs</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </Button>
              </section>
            ) : null}

            {guide.concepts.length > 0 ? (
              <div className="border-t border-[#D9D9D9] pt-6">
                <p className="font-mono-label text-xs uppercase text-[#595959]">
                  Conceitos do Atlas relacionados
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {guide.concepts.map((concept) => (
                    <Link
                      key={concept.slug}
                      href={`/atlas/${concept.slug}`}
                      className="inline-flex min-h-[36px] items-center rounded-full border border-[#D9D9D9] bg-[#FFFFFF] px-3.5 py-1 text-xs font-bold text-[#000000] hover:border-[#000000]"
                    >
                      {concept.title} ↗
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D9D9D9] pt-6">
              {prevLesson ? (
                <Button asChild variant="outline" size="md">
                  <Link href={`/academy/${guide.slug}/aulas/${prevLesson.position}`}>
                    ← Aula {prevLesson.position}
                  </Link>
                </Button>
              ) : (
                <span />
              )}

              {nextLesson ? (
                <Button asChild variant="primary" size="md">
                  <Link href={`/academy/${guide.slug}/aulas/${nextLesson.position}`}>
                    <span>Próxima aula ({nextLesson.position})</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </Button>
              ) : guide.exercises[0] ? (
                <Button asChild variant="primary" size="md">
                  <Link href={`/labs/${guide.exercises[0].slug}`}>
                    <span>Ir para a prática no Labs</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </Button>
              ) : null}
            </div>
          </article>
        </div>
      </div>
    </AppShell>
  );
}
