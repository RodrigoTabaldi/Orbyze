import { RouteLoadingShell } from '@/components/orbyze/RouteLoadingShell';

export default function InsightsLoading() {
  return (
    <RouteLoadingShell
      sectionTitle="Insights"
      currentPathOverride="/insights"
      ariaLabel="Carregando Insights"
      skeletonCount={3}
    />
  );
}
