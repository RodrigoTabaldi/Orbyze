import { RouteLoadingShell } from '@/components/orbyze/RouteLoadingShell';

export default function AcademyLoading() {
  return (
    <RouteLoadingShell
      sectionTitle="Academy"
      currentPathOverride="/academy"
      ariaLabel="Carregando Academy"
      skeletonCount={3}
    />
  );
}
