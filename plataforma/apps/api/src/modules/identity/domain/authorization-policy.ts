import type { AuthenticatedAccount, UserRole } from './account.entity.js';

export type AuthorizationOperation =
  | 'profile:read'
  | 'profile:update_display_name'
  | 'comment:create'
  | 'comment:edit_own'
  | 'report:create'
  | 'article:create_draft'
  | 'editorial:read'
  | 'editorial:write'
  | 'editorial:submit'
  | 'editorial:publish'
  | 'editorial:archive'
  | 'editorial:process_events'
  | 'report:list'
  | 'report:resolve'
  | 'moderation:read_audit'
  | 'user:replace_roles'
  | 'metrics:read_private'
  | 'radar_source:read'
  | 'radar_source:write'
  | 'radar_source:approve'
  | 'radar_triage:read'
  | 'radar_triage:write';

export interface OperationRule {
  readonly requiredRoles: readonly UserRole[];
  readonly requireVerifiedEmail: boolean;
  readonly description: string;
}

/**
 * Matriz central de autorização da Orbyze (negação por padrão).
 * Papéis são combinados explicitamente e avaliados no servidor a cada requisição.
 */
export const AUTHORIZATION_MATRIX: Record<AuthorizationOperation, OperationRule> = {
  'profile:read': {
    requiredRoles: [],
    requireVerifiedEmail: false,
    description: 'Consultar dados próprios da sessão ativa (GET /api/v1/me).',
  },
  'profile:update_display_name': {
    requiredRoles: ['member'],
    requireVerifiedEmail: false,
    description: 'Alterar apenas o próprio displayName (PATCH /api/v1/me).',
  },
  'comment:create': {
    requiredRoles: ['member'],
    requireVerifiedEmail: true,
    description: 'Publicar comentários e respostas no Hub (exige e-mail confirmado).',
  },
  'comment:edit_own': {
    requiredRoles: ['member'],
    requireVerifiedEmail: true,
    description: 'Editar apenas o texto do próprio comentário visível (exige e-mail confirmado).',
  },
  'report:create': {
    requiredRoles: ['member'],
    requireVerifiedEmail: true,
    description: 'Registrar denúncia de comentário publicado no Hub (exige e-mail confirmado).',
  },
  'article:create_draft': {
    requiredRoles: ['editor'],
    requireVerifiedEmail: true,
    description: 'Criar e revisar rascunhos editoriais (POST /api/v1/admin/articles).',
  },
  'editorial:read': {
    requiredRoles: ['editor'],
    requireVerifiedEmail: true,
    description: 'Consultar listagem, detalhes, prévias privadas e pendências do painel editorial.',
  },
  'editorial:write': {
    requiredRoles: ['editor'],
    requireVerifiedEmail: true,
    description: 'Criar conteúdos e gravar novas revisões no painel editorial.',
  },
  'editorial:submit': {
    requiredRoles: ['editor'],
    requireVerifiedEmail: true,
    description: 'Enviar revisão editorial para análise ou devolver para rascunho.',
  },
  'editorial:publish': {
    requiredRoles: ['editor'],
    requireVerifiedEmail: true,
    description: 'Publicar revisão aprovada e gerar evento durável ContentPublished.',
  },
  'editorial:archive': {
    requiredRoles: ['editor'],
    requireVerifiedEmail: true,
    description: 'Arquivar conteúdo com motivo obrigatório ou reabrir como rascunho.',
  },
  'editorial:process_events': {
    requiredRoles: ['editor'],
    requireVerifiedEmail: true,
    description: 'Processar ou reprocessar eventos duráveis pendentes do fluxo editorial.',
  },
  'report:list': {
    requiredRoles: ['moderator'],
    requireVerifiedEmail: true,
    description: 'Consultar e tratar denúncias da comunidade (GET /api/v1/admin/reports).',
  },
  'report:resolve': {
    requiredRoles: ['moderator'],
    requireVerifiedEmail: true,
    description:
      'Decidir denúncia ou moderar comentário (manter, ocultar ou restaurar com motivo).',
  },
  'moderation:read_audit': {
    requiredRoles: ['moderator'],
    requireVerifiedEmail: true,
    description: 'Consultar histórico de ações de moderação sem expor denunciantes.',
  },
  'user:replace_roles': {
    requiredRoles: ['admin'],
    requireVerifiedEmail: true,
    description:
      'Substituir papéis de uma conta com auditoria (PUT /api/v1/admin/users/{id}/roles).',
  },
  'metrics:read_private': {
    requiredRoles: ['admin'],
    requireVerifiedEmail: true,
    description: 'Consultar métricas privadas do piloto.',
  },
  'radar_source:read': {
    requiredRoles: ['editor', 'admin'],
    requireVerifiedEmail: true,
    description: 'Consultar cadastro, políticas de direitos e histórico de fontes do Radar.',
  },
  'radar_source:write': {
    requiredRoles: ['editor', 'admin'],
    requireVerifiedEmail: true,
    description: 'Cadastrar e editar metadados, endpoints e direitos de fontes do Radar.',
  },
  'radar_source:approve': {
    requiredRoles: ['editor', 'admin'],
    requireVerifiedEmail: true,
    description: 'Aprovar, pausar, retomar e arquivar fontes do Radar.',
  },
  'radar_triage:read': {
    requiredRoles: ['editor', 'admin'],
    requireVerifiedEmail: true,
    description: 'Consultar pautas triadas, agrupamentos, pontuações e rascunhos do Radar.',
  },
  'radar_triage:write': {
    requiredRoles: ['editor', 'admin'],
    requireVerifiedEmail: true,
    description: 'Executar triagem, corrigir agrupamentos/decisões e configurar pesos do Radar.',
  },
};

export type AuthorizationDecision =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly statusCode: 401 | 403;
      readonly code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'EMAIL_NOT_VERIFIED';
      readonly message: string;
    };

export function evaluateAuthorization(
  account: AuthenticatedAccount | null,
  operation: AuthorizationOperation | string,
): AuthorizationDecision {
  const rule = (AUTHORIZATION_MATRIX as Record<string, OperationRule | undefined>)[operation];
  if (!rule) {
    return {
      allowed: false,
      statusCode: 403,
      code: 'FORBIDDEN',
      message: 'Operação não autorizada por padrão.',
    };
  }

  if (!account) {
    return {
      allowed: false,
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Autenticação necessária para acessar este recurso.',
    };
  }

  if (rule.requiredRoles.length > 0) {
    const accountRoles = new Set<UserRole>(account.roles);
    const hasRequired = rule.requiredRoles.some((role) => accountRoles.has(role));
    if (!hasRequired) {
      return {
        allowed: false,
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Você não possui permissão para executar esta operação.',
      };
    }
  }

  if (rule.requireVerifiedEmail && !account.emailVerified) {
    return {
      allowed: false,
      statusCode: 403,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Confirme seu endereço de e-mail para utilizar esta funcionalidade.',
    };
  }

  return { allowed: true };
}
