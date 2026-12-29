import { AppShell } from '@/components/orbyze/AppShell';
import { AsyncState } from '@/components/orbyze/AsyncState';

export interface RouteLoadingShellProps {
  sectionTitle?: string;
  currentPathOverride?: string;
  ariaLabel: string;
  skeletonCount?: number;
}

/**
 * Esqueleto de carregamento compartilhado para transições imediatas no App Router.
 */
export function RouteLoadingShell({
  sectionTitle,
  currentPathOverride,
  ariaLabel,
  skeletonCount = 4,
}: RouteLoadingShellProps) {
  return (
    <AppShell
      sectionTitle={sectionTitle}
      currentPathOverride={currentPathOverride}
      currentProfile={null}
    >
      <div className="space-y-8" aria-busy="true" aria-label={ariaLabel}>
        <div className="space-y-3 border-b border-[#D9D9D9] pb-8">
          <div className="h-3 w-40 animate-pulse rounded bg-[#E6E6E6]" />
          <div className="h-10 w-3/4 animate-pulse rounded bg-[#E6E6E6]" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-[#E6E6E6]" />
        </div>
        <AsyncState status="loading" skeletonCount={skeletonCount}>
          <div />
        </AsyncState>
      </div>
    </AppShell>
  );
}
