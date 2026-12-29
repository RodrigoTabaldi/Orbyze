import type { Metadata } from 'next';
import { AdminAccessGate } from '@/components/admin/AdminAccessGate';
import { AdminRadarReviewDashboard } from '@/components/admin/AdminRadarReviewDashboard';
import { AppShell } from '@/components/orbyze/AppShell';
import { hasEditorialAccess } from '@/lib/admin-editorial-helpers';
import { fetchServerAdminRadarPitches } from '@/lib/admin-radar-helpers';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Revisão Editorial do Radar — Orbyze',
  robots: { index: false, follow: false },
};

export default async function AdminRadarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await getServerCurrentProfile();
  if (!hasEditorialAccess(profile)) {
    return <AdminAccessGate profile={profile} returnTo="/admin/radar" />;
  }

  const sp = await searchParams;
  const initialFilters = {
    status: typeof sp.status === 'string' ? sp.status : '',
    aiUsed: typeof sp.aiUsed === 'string' ? sp.aiUsed : '',
    q: typeof sp.q === 'string' ? sp.q : '',
  };

  const items = await fetchServerAdminRadarPitches({
    status: initialFilters.status || undefined,
    aiUsed:
      initialFilters.aiUsed === 'true'
        ? true
        : initialFilters.aiUsed === 'false'
          ? false
          : undefined,
    q: initialFilters.q || undefined,
  });

  return (
    <AppShell sectionTitle="Revisão Editorial do Radar" currentProfile={profile}>
      <AdminRadarReviewDashboard initialItems={items} initialFilters={initialFilters} />
    </AppShell>
  );
}
