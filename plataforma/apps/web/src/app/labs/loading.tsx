import { RouteLoadingShell } from '@/components/orbyze/RouteLoadingShell';

export default function LabsLoading() {
  return (
    <RouteLoadingShell
      sectionTitle="Labs"
      currentPathOverride="/labs"
      ariaLabel="Carregando Labs"
      skeletonCount={4}
    />
  );
}
