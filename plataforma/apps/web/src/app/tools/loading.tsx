import { RouteLoadingShell } from '@/components/orbyze/RouteLoadingShell';

export default function ToolsLoading() {
  return (
    <RouteLoadingShell
      sectionTitle="Tools"
      currentPathOverride="/tools"
      ariaLabel="Carregando Tools"
      skeletonCount={4}
    />
  );
}
