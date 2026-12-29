import { RouteLoadingShell } from '@/components/orbyze/RouteLoadingShell';

export default function HubLoading() {
  return (
    <RouteLoadingShell
      sectionTitle="Hub"
      currentPathOverride="/hub"
      ariaLabel="Carregando Hub"
      skeletonCount={4}
    />
  );
}
