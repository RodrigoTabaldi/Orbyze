import { ApiDomainError } from '../../../common/api-error.js';
import {
  ALL_USER_ROLES,
  isUserRole,
  normalizeRoles,
  type AuthenticatedAccount,
  type UserRole,
} from '../domain/account.entity.js';
import type { IdentityRepository, ReplaceUserRolesResult } from './identity-repository.port.js';

export class ReplaceUserRoles {
  constructor(private readonly repository: IdentityRepository) {}

  async execute(params: {
    actor: AuthenticatedAccount;
    targetUserId: string;
    rawRoles: unknown;
    requestId: string | null;
  }): Promise<ReplaceUserRolesResult> {
    const targetId = params.targetUserId.trim();
    if (!targetId) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Identificador de conta inválido.',
        statusCode: 400,
        details: [{ field: 'id', message: 'Informe um identificador válido.' }],
      });
    }

    if (!Array.isArray(params.rawRoles) || params.rawRoles.length === 0) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe ao menos um papel válido.',
        statusCode: 400,
        details: [
          {
            field: 'roles',
            message: `Informe uma lista não vazia com valores em: ${ALL_USER_ROLES.join(', ')}.`,
          },
        ],
      });
    }

    const parsedRoles: UserRole[] = [];
    for (const item of params.rawRoles) {
      if (!isUserRole(item)) {
        throw new ApiDomainError({
          code: 'INVALID_INPUT',
          message: 'Lista de papéis contém valor inválido.',
          statusCode: 400,
          details: [
            {
              field: 'roles',
              message: `Papel inválido "${String(item)}". Valores permitidos: ${ALL_USER_ROLES.join(', ')}.`,
            },
          ],
        });
      }
      parsedRoles.push(item);
    }

    const nextRoles = normalizeRoles(parsedRoles);
    return this.repository.replaceUserRoles({
      actorUserId: params.actor.id,
      actorLabel: 'user',
      targetUserId: targetId,
      nextRoles,
      requestId: params.requestId,
    });
  }
}
