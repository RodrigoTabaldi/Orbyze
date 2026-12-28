import { ApiDomainError } from '../../../common/api-error.js';
import type { AuthenticatedAccount } from '../domain/account.entity.js';
import { maskEmail, validateDisplayName } from '../domain/security-helpers.js';
import type { CurrentProfileView } from './get-current-profile.use-case.js';
import type { IdentityRepository } from './identity-repository.port.js';

export class UpdateDisplayName {
  constructor(private readonly repository: IdentityRepository) {}

  async execute(
    account: AuthenticatedAccount,
    rawDisplayName: unknown,
  ): Promise<CurrentProfileView> {
    const validated = validateDisplayName(rawDisplayName);
    if (!validated.ok) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: validated.message,
        statusCode: 400,
        details: [{ field: 'displayName', message: validated.message }],
      });
    }

    const updated = await this.repository.updateDisplayName(account.id, validated.value);
    if (!updated) {
      throw new ApiDomainError({
        code: 'USER_NOT_FOUND',
        message: 'Conta não encontrada.',
        statusCode: 404,
      });
    }

    return {
      id: updated.id,
      displayName: updated.displayName,
      roles: [...updated.roles],
      emailVerified: updated.emailVerified,
      emailMasked: maskEmail(updated.email),
    };
  }
}
