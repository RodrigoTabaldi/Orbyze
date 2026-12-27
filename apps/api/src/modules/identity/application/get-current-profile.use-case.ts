import type { AuthenticatedAccount, UserRole } from '../domain/account.entity.js';
import { maskEmail } from '../domain/security-helpers.js';

export interface CurrentProfileView {
  readonly id: string;
  readonly displayName: string;
  readonly roles: readonly UserRole[];
  readonly emailVerified: boolean;
  readonly emailMasked: string;
}

export class GetCurrentProfile {
  execute(account: AuthenticatedAccount): CurrentProfileView {
    return {
      id: account.id,
      displayName: account.displayName,
      roles: [...account.roles],
      emailVerified: account.emailVerified,
      emailMasked: maskEmail(account.email),
    };
  }
}
