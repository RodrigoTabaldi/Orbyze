import type { Metadata } from 'next';
import Link from 'next/link';
import { HubDiscussionsList } from '@/components/hub/HubDiscussionsList';
import { AppShell } from '@/components/orbyze/AppShell';
import { AreaIcon } from '@/components/orbyze/AreaIcon';
import { Button } from '@/components/ui/button';
import { hasModeratorAccess } from '@/lib/admin-moderation-helpers';
import { fetchHubDiscussions } from '@/lib/api-client';
import { HUB_GUIDELINES } from '@/lib/hub-helpers';
import { buildCanonicalUrl } from '@/lib/radar-helpers';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Orbyze Hub — Discussões da comunidade em IA',
  description:
    'Acompanhe conversas moderadas ligadas aos artigos do Orbyze Radar, com leitura aberta, respostas em um nível e transparência nas regras de convivência.',
  alternates: {
    canonical: buildCanonicalUrl('/hub'),
  },
};

export default async function HubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const cursor = typeof sp.cursor === 'string' && sp.cursor.trim() ? sp.cursor.trim() : undefined;

  const [currentProfile, hubResponse] = await Promise.all([
    getServerCurrentProfile().catch(() => null),
    fetchHubDiscussions({ limit: 12, cursor }),
  ]);

  const initialItems = hubResponse.result.ok ? hubResponse.result.data.items : [];
  const initialNextCursor = hubResponse.result.ok ? hubResponse.result.data.nextCursor : null;
  const initialError = hubResponse.result.ok ? null : hubResponse.result.errorMessage;
  const canModerate = hasModeratorAccess(currentProfile);

  return (
    <AppShell sectionTitle="Hub" currentProfile={currentProfile}>
      <div className="space-y-10">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D9D9D9] pb-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-mono-label text-xs uppercase tracking-widest text-[#595959]">
              <AreaIcon area="hub" className="h-4 w-4 text-[#000000]" />
              <span>ORBYZE HUB · COMUNIDADE DO PILOTO</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[#000000] sm:text-4xl">
              Conversas ancoradas nos artigos do Radar
            </h1>
            <p className="max-w-[70ch] text-base leading-relaxed text-[#242424]">
              Leitura aberta a qualquer visitante. Com uma conta autenticada e e-mail confirmado,
              participe com apelido público mantendo seu e-mail privado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canModerate ? (
              <Button asChild variant="primary" size="sm">
                <Link href="/admin/moderacao">Fila de moderação</Link>
              </Button>
            ) : null}
            {!currentProfile ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/entrar?returnTo=%2Fhub">Entre para participar</Link>
              </Button>
            ) : null}
          </div>
        </header>

        <section
          aria-labelledby="hub-regras-heading"
          className="rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-6 space-y-3"
        >
          <h2
            id="hub-regras-heading"
            className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]"
          >
            Regras de convivência da comunidade
          </h2>
          <ul className="grid grid-cols-1 gap-2 text-sm text-[#242424] md:grid-cols-2">
            {HUB_GUIDELINES.map((rule) => (
              <li key={rule} className="leading-relaxed">
                • {rule}
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Discussões ativas nos artigos do Radar">
          <HubDiscussionsList
            initialItems={initialItems}
            initialNextCursor={initialNextCursor}
            initialError={initialError}
          />
        </section>
      </div>
    </AppShell>
  );
}
