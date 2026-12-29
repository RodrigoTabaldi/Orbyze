import { AppShell } from '@/components/orbyze/AppShell';
import { AsyncState } from '@/components/orbyze/AsyncState';

export default function RadarLoading() {
  return (
    <AppShell sectionTitle="Radar" currentPathOverride="/radar">
      <div className="space-y-8" aria-busy="true" aria-label="Carregando Radar">
        <div className="space-y-3 border-b border-[#D9D9D9] pb-8">
          <div className="h-3 w-40 animate-pulse rounded bg-[#E6E6E6]" />
          <div className="h-10 w-3/4 animate-pulse rounded bg-[#E6E6E6]" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-[#E6E6E6]" />
        </div>
        <AsyncState status="loading" skeletonCount={4}>
          <div />
        </AsyncState>
      </div>
    </AppShell>
  );
}
