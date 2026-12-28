import type { Metadata } from 'next';
import { AdminAccessGate } from '@/components/admin/AdminAccessGate';
import { AdminContentsDashboard } from '@/components/admin/AdminContentsDashboard';
import { AppShell } from '@/components/orbyze/AppShell';
import {
  fetchServerAdminContents,
  fetchServerEditorialPendencies,
  fetchServerEditorialReferences,
  hasEditorialAccess,
} from '@/lib/admin-editorial-helpers';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Painel Editorial — Orbyze',
  robots: { index: false, follow: false },
};

export default async function AdminContentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await getServerCurrentProfile();
  if (!hasEditorialAccess(profile)) {
    return <AdminAccessGate profile={profile} returnTo="/admin/conteudos" />;
  }

  const sp = await searchParams;
  const initialFilters = {
    kind: typeof sp.kind === 'string' ? sp.kind : '',
    authorId: typeof sp.authorId === 'string' ? sp.authorId : '',
    status: typeof sp.status === 'string' ? sp.status : '',
    workingState: typeof sp.workingState === 'string' ? sp.workingState : '',
    dateFrom: typeof sp.dateFrom === 'string' ? sp.dateFrom : '',
    dateTo: typeof sp.dateTo === 'string' ? sp.dateTo : '',
    q: typeof sp.q === 'string' ? sp.q : '',
  };

  const [items, pendencies, references] = await Promise.all([
    fetchServerAdminContents(initialFilters),
    fetchServerEditorialPendencies(),
    fetchServerEditorialReferences(),
  ]);

  return (
    <AppShell sectionTitle="Painel Editorial" currentProfile={profile}>
      <AdminContentsDashboard
        initialItems={items}
        initialPendencies={pendencies}
        references={references}
        initialFilters={initialFilters}
      />
    </AppShell>
  );
}
