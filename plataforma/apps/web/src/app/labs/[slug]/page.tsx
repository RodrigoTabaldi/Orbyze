import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExercisePlayer } from '@/components/labs/ExercisePlayer';
import { AppShell } from '@/components/orbyze/AppShell';
import { getServerExerciseDetail } from '@/lib/server-labs';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function LabsExercisePage({ params }: PageProps) {
  const { slug } = await params;
  const [profile, detailRes] = await Promise.all([
    getServerCurrentProfile(),
    getServerExerciseDetail(slug),
  ]);

  if (detailRes.notFound) {
    notFound();
  }

  return (
    <AppShell sectionTitle="Labs" currentProfile={profile}>
      <div className="mx-auto max-w-3xl space-y-6">
        <nav
          aria-label="Navegação de retorno"
          className="flex flex-wrap items-center gap-3 text-sm"
        >
          <Link
            href="/labs"
            className="inline-flex min-h-[44px] items-center font-bold text-[#000000] underline underline-offset-4"
          >
            ← Voltar ao Labs
          </Link>
          {detailRes.exercise?.guide ? (
            <span className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
              / {detailRes.exercise.guide.guideTitle}
            </span>
          ) : null}
        </nav>

        {detailRes.error || !detailRes.exercise ? (
          <div role="alert" className="border-2 border-[#000000] bg-[#F2F2F2] p-6">
            <h1 className="text-xl font-bold text-[#000000]">
              Não foi possível carregar o exercício
            </h1>
            <p className="mt-2 text-sm text-[#595959]">
              {detailRes.error ?? 'Tente novamente em alguns instantes.'}
            </p>
          </div>
        ) : (
          <>
            <header className="space-y-3">
              <p className="font-mono-label text-xs uppercase tracking-widest text-[#595959]">
                LABS / EXERCÍCIO {detailRes.exercise.guide?.position ?? 1}
              </p>
              <h1 className="text-3xl font-bold leading-tight text-[#000000] sm:text-4xl">
                {detailRes.exercise.title}
              </h1>
              {detailRes.exercise.summary ? (
                <p className="text-base leading-relaxed text-[#595959]">
                  {detailRes.exercise.summary}
                </p>
              ) : null}
            </header>

            <ExercisePlayer initialExercise={detailRes.exercise} />
          </>
        )}
      </div>
    </AppShell>
  );
}
