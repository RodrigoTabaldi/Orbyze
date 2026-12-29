import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdminAccessGate } from '@/components/admin/AdminAccessGate';
import { AdminRadarPitchDetail } from '@/components/admin/AdminRadarPitchDetail';
import { AppShell } from '@/components/orbyze/AppShell';
import { hasEditorialAccess } from '@/lib/admin-editorial-helpers';
import { fetchServerAdminRadarPitchDetail } from '@/lib/admin-radar-helpers';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Revisão de Pauta do Radar — Orbyze',
  robots: { index: false, follow: false },
};

export default async function AdminRadarPitchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getServerCurrentProfile();
  if (!hasEditorialAccess(profile)) {
    return (
      <AdminAccessGate profile={profile} returnTo={`/admin/radar/${encodeURIComponent(id)}`} />
    );
  }

  const detail = await fetchServerAdminRadarPitchDetail(id);
  if (!detail) {
    notFound();
  }

  return (
    <AppShell sectionTitle="Revisão de Pauta — Radar" currentProfile={profile}>
      <AdminRadarPitchDetail initialDetail={detail} />
    </AppShell>
  );
}
