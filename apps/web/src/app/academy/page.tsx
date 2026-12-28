import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { AppShell } from '@/components/orbyze/AppShell';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { ProgressSummary } from '@/components/orbyze/ProgressSummary';
import { Badge } from '@/components/ui/badge';
import { fetchMyLearningProgress, fetchPublishedGuides } from '@/lib/api-client';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Orbyze Academy — Guias e trilhas de estudo em IA',
  description:
    'Três guias curtos em português com exemplo resolvido passo a passo e dois exercícios práticos por trilha, sem exigir cadastro.',
};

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

export default async function AcademyCatalogPage() {
  const forwardedHeaders = await getForwardedCookieHeaders();

  const [profile, guidesRes, progressRes] = await Promise.all([
    getServerCurrentProfile().catch(() => null),
    fetchPublishedGuides(),
    fetchMyLearningProgress({ headers: forwardedHeaders }),
  ]);

  if (!guidesRes.result.ok) {
    return (
      <AppShell sectionTitle="Academy" currentProfile={profile}>
        <AsyncState
          status="error"
          errorTitle="Não foi possível carregar a Orbyze Academy"
          errorDescription={guidesRes.result.errorMessage}
        />
      </AppShell>
    );
  }

  const guides = guidesRes.result.data.items;
  const progressBySlug = new Map(
    (progressRes.result.ok ? progressRes.result.data.guides : []).map((item) => [
      item.guideSlug,
      item,
    ]),
  );

  return (
    <AppShell sectionTitle="Academy" currentProfile={profile}>
      <header className="mb-10 space-y-3 border-b border-[#D9D9D9] pb-8">
        <p className="font-mono-label text-xs font-bold uppercase tracking-widest text-[#595959]">
          ORBYZE ACADEMY · GUIAS E TRILHAS
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-[#000000] sm:text-5xl">
          Aprenda com exemplos resolvidos e pratique em seguida
        </h1>
        <p className="orbyze-prose text-[#595959]">
          Cada guia entrega um resultado observável, apresenta um exemplo anotado passo a passo e
          termina com dois exercícios preparados para o Orbyze Labs. Leitura livre sem cadastro.
        </p>
      </header>

      {guides.length === 0 ? (
        <AsyncState
          status="empty"
          emptyTitle="Nenhum guia publicado"
          emptyDescription="Os guias da Orbyze Academy aparecerão aqui após publicação editorial."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {guides.map((guide, index) => {
            const prog = progressBySlug.get(guide.slug);
            const completed = prog?.completedCount ?? 0;
            const total = prog?.totalCount ?? guide.exerciseCount;

            return (
              <div key={guide.id} className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="solid">GUIA 0{index + 1}</Badge>
                  <Badge variant="outline">{guide.estimatedMinutes} MIN</Badge>
                  <Badge variant="subtle">{guide.level}</Badge>
                </div>

                <ProgressSummary
                  trackLabel={`ACADEMY / ${guide.slug.toUpperCase()}`}
                  title={guide.title}
                  description={guide.objective}
                  completed={completed}
                  total={total}
                  nextPracticeTitle={
                    prog?.nextExercise?.title ??
                    (completed >= total && total > 0
                      ? 'Todos os exercícios concluídos'
                      : 'Abrir guia e começar pelo exemplo resolvido')
                  }
                  resumeHref={`/academy/${guide.slug}`}
                  className="flex-1"
                />

                <div className="rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-4 space-y-2 text-xs text-[#242424]">
                  <p>
                    <strong className="font-bold text-[#000000]">Público:</strong> {guide.audience}
                  </p>
                  <p>
                    <strong className="font-bold text-[#000000]">Entrega:</strong>{' '}
                    {guide.deliverable}
                  </p>
                  {guide.concepts.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="font-mono-label text-[11px] uppercase text-[#595959]">
                        Atlas:
                      </span>
                      {guide.concepts.map((concept) => (
                        <Link
                          key={concept.slug}
                          href={`/atlas/${concept.slug}`}
                          className="font-mono-label text-[11px] font-bold text-[#000000] underline underline-offset-4"
                        >
                          {concept.title}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
