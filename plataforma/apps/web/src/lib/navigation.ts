export type NavDestinationId =
  | 'inicio'
  | 'radar'
  | 'artigos-cientificos'
  | 'atlas'
  | 'academy'
  | 'tools'
  | 'labs'
  | 'hub'
  | 'insights'
  | 'meu-espaco';

export type NavGroupId = 'descoberta' | 'aprendizagem' | 'participacao';

export interface NavDestination {
  readonly id: NavDestinationId;
  readonly label: string;
  readonly fullName: string;
  readonly description: string;
  readonly href: string;
  readonly group: NavGroupId;
  /** Destinos funcionais habilitados na navegação pública nesta etapa */
  readonly publicEnabled: boolean;
  /** Etapa do roteiro responsável por habilitar a rota publicamente */
  readonly enabledInStage: string;
}

export const NAV_GROUP_LABELS: Record<NavGroupId, string> = {
  descoberta: 'Descoberta',
  aprendizagem: 'Aprendizagem',
  participacao: 'Participação',
};

/**
 * Catálogo canônico das 9 áreas da Orbyze com descrições em português.
 * Apenas destinos realmente funcionais recebem `publicEnabled: true` no ambiente público;
 * os demais permanecem testáveis no catálogo local `/dev/componentes` até sua respectiva etapa.
 */
export const ORBYZE_NAV_DESTINATIONS: readonly NavDestination[] = [
  {
    id: 'inicio',
    label: 'Início',
    fullName: 'Orbyze Início',
    description: 'Ponto de partida com desafio rápido, novidades do Radar e objetivos práticos.',
    href: '/',
    group: 'descoberta',
    publicEnabled: true,
    enabledInStage: 'Etapa 06 (ativa)',
  },
  {
    id: 'radar',
    label: 'Notícias',
    fullName: 'Notícias',
    description: 'Notícias e análises de IA com fontes verificadas e datas de revisão.',
    href: '/radar?type=news',
    group: 'descoberta',
    publicEnabled: true,
    enabledInStage: 'Etapa 08 (ativa)',
  },
  {
    id: 'artigos-cientificos',
    label: 'Artigos científicos',
    fullName: 'Artigos científicos',
    description: 'Pesquisas e artigos científicos sobre inteligência artificial.',
    href: '/artigos-cientificos',
    group: 'descoberta',
    publicEnabled: true,
    enabledInStage: 'Área inicial',
  },
  {
    id: 'atlas',
    label: 'Atlas IA',
    fullName: 'Atlas IA',
    description: 'Mapa interativo de conceitos com níveis de leitura e pré-requisitos.',
    href: '/atlas',
    group: 'descoberta',
    publicEnabled: true,
    enabledInStage: 'Etapa 09 (ativa)',
  },
  {
    id: 'academy',
    label: 'Aprender',
    fullName: 'Aprender',
    description: 'Guias e trilhas de estudo em português com exemplos resolvidos.',
    href: '/academy',
    group: 'aprendizagem',
    publicEnabled: true,
    enabledInStage: 'Etapa 10 (ativa)',
  },
  {
    id: 'labs',
    label: 'Labs',
    fullName: 'Orbyze Labs',
    description: 'Exercícios com correção imediata por gabarito revisado e pistas.',
    href: '/labs',
    group: 'aprendizagem',
    publicEnabled: true,
    enabledInStage: 'Etapa 11 (ativa)',
  },
  {
    id: 'tools',
    label: 'Tools',
    fullName: 'Orbyze Tools',
    description: 'Catálogo, comparação de ferramentas e calculadora de consumo.',
    href: '/tools',
    group: 'descoberta',
    publicEnabled: true,
    enabledInStage: 'Etapa 13 (ativa)',
  },
  {
    id: 'hub',
    label: 'Comunidade',
    fullName: 'Comunidade',
    description: 'Conversas moderadas da comunidade em torno de dúvidas concretas.',
    href: '/hub',
    group: 'participacao',
    publicEnabled: true,
    enabledInStage: 'Etapa 14 (ativa)',
  },
  {
    id: 'insights',
    label: 'Insights',
    fullName: 'Orbyze Insights',
    description: 'Indicadores agregados de aprendizagem e acompanhamento do piloto.',
    href: '/insights',
    group: 'participacao',
    publicEnabled: true,
    enabledInStage: 'Etapa 18',
  },
  {
    id: 'meu-espaco',
    label: 'Meu espaço',
    fullName: 'Meu espaço',
    description: 'Guias salvos, histórico de prática e retomada em outro dispositivo.',
    href: '/meu-espaco',
    group: 'aprendizagem',
    publicEnabled: true,
    enabledInStage: 'Etapa 12',
  },
] as const;

export function getNavigationDestinations(options?: {
  includeUpcoming?: boolean;
}): NavDestination[] {
  if (options?.includeUpcoming) {
    return [...ORBYZE_NAV_DESTINATIONS];
  }
  return ORBYZE_NAV_DESTINATIONS.filter((item) => item.publicEnabled);
}

export function groupDestinations(
  destinations: readonly NavDestination[],
): Array<{ group: NavGroupId; label: string; items: NavDestination[] }> {
  const order: NavGroupId[] = ['descoberta', 'aprendizagem', 'participacao'];
  return order
    .map((group) => ({
      group,
      label: NAV_GROUP_LABELS[group],
      items: destinations.filter((d) => d.group === group),
    }))
    .filter((section) => section.items.length > 0);
}

export function isActivePath(currentPath: string, targetHref: string): boolean {
  const normalizedCurrent = (currentPath.split('?')[0] ?? '').replace(/\/+$/, '') || '/';
  const normalizedTarget = (targetHref.split('?')[0] ?? '').replace(/\/+$/, '') || '/';
  if (normalizedTarget === '/') {
    return normalizedCurrent === '/';
  }
  return (
    normalizedCurrent === normalizedTarget || normalizedCurrent.startsWith(`${normalizedTarget}/`)
  );
}
