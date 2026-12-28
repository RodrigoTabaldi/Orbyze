import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdminAccessGate } from '@/components/admin/AdminAccessGate';
import { EditorialContentEditor } from '@/components/admin/EditorialContentEditor';
import { AppShell } from '@/components/orbyze/AppShell';
import {
  fetchServerAdminContentDetail,
  fetchServerEditorialReferences,
  hasEditorialAccess,
} from '@/lib/admin-editorial-helpers';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Editar Conteúdo — Painel Editorial — Orbyze',
  robots: { index: false, follow: false },
};

export default async function AdminEditContentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getServerCurrentProfile();
  if (!hasEditorialAccess(profile) || !profile) {
    return <AdminAccessGate profile={profile} returnTo={`/admin/conteudos/${id}`} />;
  }

  const [detail, references] = await Promise.all([
    fetchServerAdminContentDetail(id),
    fetchServerEditorialReferences(),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <AppShell sectionTitle="Editar Conteúdo" currentProfile={profile}>
      <EditorialContentEditor
        initialDetail={detail}
        actorName={profile.displayName}
        references={references}
      />
    </AppShell>
  );
}
