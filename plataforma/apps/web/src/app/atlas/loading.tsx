import { RouteLoadingShell } from '@/components/orbyze/RouteLoadingShell';

export default function AtlasLoading() {
  return (
    <RouteLoadingShell
      sectionTitle="Atlas"
      currentPathOverride="/atlas"
      ariaLabel="Carregando Atlas"
      skeletonCount={3}
    />
  );
}
