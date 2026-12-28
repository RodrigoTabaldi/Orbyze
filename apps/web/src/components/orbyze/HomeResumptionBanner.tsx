'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createOrbyzePublicClient, type MeuEspacoDashboardResponse } from '@orbyze/contracts';
import { Button } from '@/components/ui/button';

export function HomeResumptionBanner() {
  const [dashboard, setDashboard] = useState<MeuEspacoDashboardResponse | null>(null);

  useEffect(() => {
    let active = true;
    const client = createOrbyzePublicClient({ baseUrl: '' });
    client
      .getMeuEspacoDashboard({ credentials: 'include' })
      .then((res) => {
        if (active && res.ok) {
          setDashboard(res.data);
        }
      })
      .catch(() => {
        // Silencioso: home continua funcional mesmo sem progresso carregado
      });
    return () => {
      active = false;
    };
  }, []);

  if (!dashboard) {
    return null;
  }

  const hasProgress =
    dashboard.totals.completedExercises > 0 ||
    dashboard.totals.inProgressGuides > 0 ||
    dashboard.totals.favoriteGuides > 0 ||
    Boolean(dashboard.importPreview?.eligible);

  if (!hasProgress && !dashboard.nextActivity) {
    return null;
  }

  return (
    <section
      aria-label="Retomar aprendizagem"
      className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#000000] bg-[#FFFFFF] px-6 py-5"
      data-testid="home-resumption-banner"
    >
      <div>
        <p className="font-mono-label text-xs uppercase text-[#595959]">Meu espaço · Retomada</p>
        <p className="mt-1 text-base font-bold text-[#000000]">
          {dashboard.importPreview?.eligible
            ? 'Você tem progresso de visitante pronto para importar para sua conta.'
            : dashboard.nextActivity
              ? `${dashboard.nextActivity.label} (${dashboard.totals.completedExercises}/${dashboard.totals.totalExercises} práticas)`
              : `${dashboard.totals.completedExercises}/${dashboard.totals.totalExercises} práticas concluídas`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {dashboard.nextActivity ? (
          <Button asChild size="sm">
            <Link href={dashboard.nextActivity.href}>{dashboard.nextActivity.label}</Link>
          </Button>
        ) : null}
        <Button asChild variant="outline" size="sm">
          <Link href="/meu-espaco">Abrir Meu espaço</Link>
        </Button>
      </div>
    </section>
  );
}
