import { RouteLoadingShell } from '@/components/orbyze/RouteLoadingShell';

export default function BuscarLoading() {
  return (
    <RouteLoadingShell
      currentPathOverride="/buscar"
      ariaLabel="Carregando busca"
      skeletonCount={4}
    />
  );
}
