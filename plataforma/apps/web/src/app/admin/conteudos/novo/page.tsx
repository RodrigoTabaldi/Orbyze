import type { Metadata } from 'next';
import { AdminAccessGate } from '@/components/admin/AdminAccessGate';
import { EditorialContentEditor } from '@/components/admin/EditorialContentEditor';
import { AppShell } from '@/components/orbyze/AppShell';
import { fetchServerEditorialReferences, hasEditorialAccess } from '@/lib/admin-editorial-helpers';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Novo Conteúdo — Painel Editorial — Orbyze',
  robots: { index: false, follow: false },
};

const VALID_KINDS = new Set(['ARTICLE', 'CONCEPT', 'GUIDE', 'EXERCISE', 'TOOL']);

export default async function AdminNewContentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await getServerCurrentProfile();
  if (!hasEditorialAccess(profile) || !profile) {
    return <AdminAccessGate profile={profile} returnTo="/admin/conteudos/novo" />;
  }

  const sp = await searchParams;
  const rawKind = typeof sp.kind === 'string' ? sp.kind.toUpperCase() : 'ARTICLE';
  const defaultKind = (VALID_KINDS.has(rawKind) ? rawKind : 'ARTICLE') as
    'ARTICLE' | 'CONCEPT' | 'GUIDE' | 'EXERCISE' | 'TOOL';

  const references = await fetchServerEditorialReferences();

  return (
    <AppShell sectionTitle="Novo Conteúdo" currentProfile={profile}>
      <EditorialContentEditor
        initialDetail={null}
        defaultKind={defaultKind}
        actorName={profile.displayName}
        references={references}
      />
    </AppShell>
  );
}
