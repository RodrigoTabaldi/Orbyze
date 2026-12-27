import type { AccountIdentity } from '../domain/account.entity.js';

export interface IdentityReader {
  findById(accountId: string): Promise<AccountIdentity | null>;
}
