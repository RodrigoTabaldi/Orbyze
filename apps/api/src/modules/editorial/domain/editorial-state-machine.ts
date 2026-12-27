export const EDITORIAL_CONTENT_KINDS = [
  'ARTICLE',
  'CONCEPT',
  'GUIDE',
  'EXERCISE',
  'TOOL',
] as const;

export type EditorialContentKind = (typeof EDITORIAL_CONTENT_KINDS)[number];

export const EDITORIAL_PUBLIC_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type EditorialPublicStatus = (typeof EDITORIAL_PUBLIC_STATUSES)[number];

export const EDITORIAL_REVISION_STATES = ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'] as const;
export type EditorialRevisionState = (typeof EDITORIAL_REVISION_STATES)[number];

export const EDITORIAL_ACTIONS = [
  'CREATE_DRAFT',
  'SAVE_REVISION',
  'SUBMIT_REVIEW',
  'RETURN_TO_DRAFT',
  'PUBLISH',
  'ARCHIVE',
  'RESTORE_DRAFT',
] as const;

export type EditorialAction = (typeof EDITORIAL_ACTIONS)[number];

export interface EditorialTransitionRule {
  readonly action: EditorialAction;
  readonly fromRevisionState: EditorialRevisionState | null;
  readonly toRevisionState: EditorialRevisionState;
  readonly allowedPublicStatuses: readonly EditorialPublicStatus[];
  readonly resultingPublicStatus: EditorialPublicStatus | 'UNCHANGED';
  readonly description: string;
}

/**
 * Tabela canônica de transições permitidas na máquina de estados editorial da Orbyze.
 * O estado da revisão (DRAFT, IN_REVIEW, PUBLISHED, ARCHIVED) é estritamente separado
 * do estado público do conteúdo (DRAFT, PUBLISHED, ARCHIVED): um conteúdo PUBLISHED
 * pode ter simultaneamente uma nova revisão de trabalho em DRAFT ou IN_REVIEW.
 */
export const EDITORIAL_TRANSITION_TABLE: readonly EditorialTransitionRule[] = [
  {
    action: 'CREATE_DRAFT',
    fromRevisionState: null,
    toRevisionState: 'DRAFT',
    allowedPublicStatuses: ['DRAFT'],
    resultingPublicStatus: 'DRAFT',
    description: 'Cria o conteúdo com revisão inicial 1 em rascunho (não visível ao público).',
  },
  {
    action: 'SAVE_REVISION',
    fromRevisionState: 'DRAFT',
    toRevisionState: 'DRAFT',
    allowedPublicStatuses: ['DRAFT', 'PUBLISHED'],
    resultingPublicStatus: 'UNCHANGED',
    description:
      'Salva uma nova revisão imutável (versão + 1) em rascunho preservando a versão pública vigente.',
  },
  {
    action: 'SAVE_REVISION',
    fromRevisionState: 'PUBLISHED',
    toRevisionState: 'DRAFT',
    allowedPublicStatuses: ['PUBLISHED'],
    resultingPublicStatus: 'PUBLISHED',
    description:
      'Inicia uma nova revisão em rascunho a partir da versão publicada sem alterar o que o leitor vê.',
  },
  {
    action: 'SUBMIT_REVIEW',
    fromRevisionState: 'DRAFT',
    toRevisionState: 'IN_REVIEW',
    allowedPublicStatuses: ['DRAFT', 'PUBLISHED'],
    resultingPublicStatus: 'UNCHANGED',
    description:
      'Valida todos os campos obrigatórios do tipo e referências e move a revisão para revisão editorial.',
  },
  {
    action: 'RETURN_TO_DRAFT',
    fromRevisionState: 'IN_REVIEW',
    toRevisionState: 'DRAFT',
    allowedPublicStatuses: ['DRAFT', 'PUBLISHED'],
    resultingPublicStatus: 'UNCHANGED',
    description: 'Devolve a revisão em análise para ajustes em rascunho com comentário opcional.',
  },
  {
    action: 'PUBLISH',
    fromRevisionState: 'IN_REVIEW',
    toRevisionState: 'PUBLISHED',
    allowedPublicStatuses: ['DRAFT', 'PUBLISHED'],
    resultingPublicStatus: 'PUBLISHED',
    description:
      'Promove transacionalmente a revisão em análise para revisão pública vigente e registra evento durável ContentPublished.',
  },
  {
    action: 'ARCHIVE',
    fromRevisionState: 'DRAFT',
    toRevisionState: 'ARCHIVED',
    allowedPublicStatuses: ['DRAFT', 'PUBLISHED'],
    resultingPublicStatus: 'ARCHIVED',
    description:
      'Arquiva o conteúdo com motivo obrigatório, retirando-o imediatamente das leituras públicas.',
  },
  {
    action: 'ARCHIVE',
    fromRevisionState: 'IN_REVIEW',
    toRevisionState: 'ARCHIVED',
    allowedPublicStatuses: ['DRAFT', 'PUBLISHED'],
    resultingPublicStatus: 'ARCHIVED',
    description:
      'Arquiva o conteúdo com motivo obrigatório, cancelando a revisão pendente e retirando-o do público.',
  },
  {
    action: 'ARCHIVE',
    fromRevisionState: 'PUBLISHED',
    toRevisionState: 'ARCHIVED',
    allowedPublicStatuses: ['PUBLISHED'],
    resultingPublicStatus: 'ARCHIVED',
    description:
      'Retira um conteúdo publicado do ar com motivo registrado e gera evento durável ContentArchived.',
  },
  {
    action: 'RESTORE_DRAFT',
    fromRevisionState: 'ARCHIVED',
    toRevisionState: 'DRAFT',
    allowedPublicStatuses: ['ARCHIVED'],
    resultingPublicStatus: 'DRAFT',
    description:
      'Reabre um conteúdo arquivado criando uma nova revisão em rascunho (exige nova revisão antes de republicar).',
  },
] as const;

export interface AvailableTransition {
  readonly action: Exclude<EditorialAction, 'CREATE_DRAFT'>;
  readonly label: string;
  readonly allowed: boolean;
  readonly disabledReason: string | null;
  readonly nextRevisionState: EditorialRevisionState | null;
}

export interface TransitionEvaluationResult {
  readonly allowed: boolean;
  readonly nextRevisionState: EditorialRevisionState | null;
  readonly reason: string | null;
}

export function evaluateEditorialTransition(input: {
  readonly action: Exclude<EditorialAction, 'CREATE_DRAFT'>;
  readonly publicStatus: EditorialPublicStatus;
  readonly workingRevisionState: EditorialRevisionState;
}): TransitionEvaluationResult {
  const { action, publicStatus, workingRevisionState } = input;

  if (publicStatus === 'ARCHIVED') {
    if (action === 'RESTORE_DRAFT') {
      return { allowed: true, nextRevisionState: 'DRAFT', reason: null };
    }
    if (action === 'ARCHIVE') {
      return {
        allowed: false,
        nextRevisionState: null,
        reason: 'Este conteúdo já está arquivado.',
      };
    }
    return {
      allowed: false,
      nextRevisionState: null,
      reason: 'Conteúdo arquivado precisa ser reaberto como rascunho antes de editar ou publicar.',
    };
  }

  switch (action) {
    case 'SAVE_REVISION': {
      if (workingRevisionState === 'IN_REVIEW') {
        return {
          allowed: false,
          nextRevisionState: null,
          reason:
            'A revisão atual está em revisão editorial. Devolva-a para rascunho antes de gravar novas edições.',
        };
      }
      if (workingRevisionState === 'DRAFT' || workingRevisionState === 'PUBLISHED') {
        return { allowed: true, nextRevisionState: 'DRAFT', reason: null };
      }
      return {
        allowed: false,
        nextRevisionState: null,
        reason: 'Estado atual da revisão não permite salvar uma nova edição.',
      };
    }

    case 'SUBMIT_REVIEW': {
      if (workingRevisionState === 'DRAFT') {
        return { allowed: true, nextRevisionState: 'IN_REVIEW', reason: null };
      }
      if (workingRevisionState === 'IN_REVIEW') {
        return {
          allowed: false,
          nextRevisionState: null,
          reason: 'Esta revisão já foi enviada e aguarda aprovação para publicação.',
        };
      }
      if (workingRevisionState === 'PUBLISHED') {
        return {
          allowed: false,
          nextRevisionState: null,
          reason: 'Salve uma nova revisão em rascunho antes de enviar alterações para revisão.',
        };
      }
      return {
        allowed: false,
        nextRevisionState: null,
        reason: 'Apenas revisões em rascunho podem ser enviadas para revisão.',
      };
    }

    case 'RETURN_TO_DRAFT': {
      if (workingRevisionState === 'IN_REVIEW') {
        return { allowed: true, nextRevisionState: 'DRAFT', reason: null };
      }
      return {
        allowed: false,
        nextRevisionState: null,
        reason: 'Somente revisões em análise (IN_REVIEW) podem ser devolvidas para rascunho.',
      };
    }

    case 'PUBLISH': {
      if (workingRevisionState === 'IN_REVIEW') {
        return { allowed: true, nextRevisionState: 'PUBLISHED', reason: null };
      }
      if (workingRevisionState === 'DRAFT') {
        return {
          allowed: false,
          nextRevisionState: null,
          reason: 'Envie a revisão para análise (IN_REVIEW) antes de publicar.',
        };
      }
      if (workingRevisionState === 'PUBLISHED') {
        return {
          allowed: false,
          nextRevisionState: null,
          reason: 'Esta revisão já é a versão pública vigente.',
        };
      }
      return {
        allowed: false,
        nextRevisionState: null,
        reason: 'A revisão precisa estar em revisão (IN_REVIEW) para ser publicada.',
      };
    }

    case 'ARCHIVE': {
      return { allowed: true, nextRevisionState: 'ARCHIVED', reason: null };
    }

    case 'RESTORE_DRAFT': {
      return {
        allowed: false,
        nextRevisionState: null,
        reason: 'Somente conteúdos arquivados podem ser reabertos como rascunho.',
      };
    }
  }
}

const ACTION_LABELS: Record<Exclude<EditorialAction, 'CREATE_DRAFT'>, string> = {
  SAVE_REVISION: 'Salvar nova revisão',
  SUBMIT_REVIEW: 'Enviar para revisão',
  RETURN_TO_DRAFT: 'Devolver para rascunho',
  PUBLISH: 'Publicar revisão',
  ARCHIVE: 'Arquivar conteúdo',
  RESTORE_DRAFT: 'Reabrir como rascunho',
};

export function computeAvailableTransitions(
  publicStatus: EditorialPublicStatus,
  workingRevisionState: EditorialRevisionState,
): AvailableTransition[] {
  const actions: Array<Exclude<EditorialAction, 'CREATE_DRAFT'>> = [
    'SAVE_REVISION',
    'SUBMIT_REVIEW',
    'RETURN_TO_DRAFT',
    'PUBLISH',
    'ARCHIVE',
    'RESTORE_DRAFT',
  ];

  return actions.map((action) => {
    const evaluation = evaluateEditorialTransition({
      action,
      publicStatus,
      workingRevisionState,
    });
    return {
      action,
      label: ACTION_LABELS[action],
      allowed: evaluation.allowed,
      disabledReason: evaluation.reason,
      nextRevisionState: evaluation.nextRevisionState,
    };
  });
}
