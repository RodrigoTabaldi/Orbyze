import type { Metadata } from 'next';
import { AppShell } from '@/components/orbyze/AppShell';
import { MeuEspacoClient } from '@/components/meu-espaco/MeuEspacoClient';
import { getServerMeuEspacoDashboard } from '@/lib/server-meu-espaco';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Meu espaço · Orbyze',
  description: 'Retome guias em andamento, favoritos e atividades concluídas.',
};

export default async function MeuEspacoPage() {
  const [profile, dashboard] = await Promise.all([
    getServerCurrentProfile().catch(() => null),
    getServerMeuEspacoDashboard(),
  ]);

  const fallbackDashboard = dashboard ?? {
    actorKind: profile ? ('account' as const) : ('anonymous' as const),
    retentionDays: 30,
    lastActivityAt: null,
    totals: {
      totalGuides: 0,
      completedGuides: 0,
      inProgressGuides: 0,
      favoriteGuides: 0,
      completedExercises: 0,
      totalExercises: 0,
    },
    nextActivity: null,
    importPreview: null,
    continueGuides: [],
    favoriteGuides: [],
    completedGuides: [],
    allGuides: [],
  };

  return (
    <AppShell currentProfile={profile}>
      <MeuEspacoClient initialDashboard={fallbackDashboard} isAuthenticated={Boolean(profile)} />
    </AppShell>
  );
}
