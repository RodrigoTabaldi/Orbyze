import type { Metadata } from 'next';
import { AdminModerationDashboard } from '@/components/admin/AdminModerationDashboard';
import { ModeratorAccessGate } from '@/components/admin/ModeratorAccessGate';
import { AppShell } from '@/components/orbyze/AppShell';
import {
  fetchServerModerationActions,
  fetchServerModerationQueue,
  hasModeratorAccess,
} from '@/lib/admin-moderation-helpers';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Fila de Moderação — Orbyze',
  robots: { index: false, follow: false },
};

export default async function AdminModerationPage() {
  const profile = await getServerCurrentProfile();
  if (!hasModeratorAccess(profile)) {
    return <ModeratorAccessGate profile={profile} returnTo="/admin/moderacao" />;
  }

  const [queueRes, actionsRes] = await Promise.all([
    fetchServerModerationQueue({ status: 'OPEN', limit: 40 }),
    fetchServerModerationActions(25),
  ]);

  return (
    <AppShell sectionTitle="Moderação" currentProfile={profile} currentPathOverride="/hub">
      <AdminModerationDashboard
        initialReports={queueRes.items}
        initialActions={actionsRes.items}
        initialError={queueRes.errorMessage}
      />
    </AppShell>
  );
}
