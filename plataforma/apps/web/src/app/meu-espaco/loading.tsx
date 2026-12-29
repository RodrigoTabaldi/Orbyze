import { RouteLoadingShell } from '@/components/orbyze/RouteLoadingShell';

export default function MeuEspacoLoading() {
  return (
    <RouteLoadingShell
      sectionTitle="Meu espaço"
      currentPathOverride="/meu-espaco"
      ariaLabel="Carregando Meu espaço"
      skeletonCount={3}
    />
  );
}
