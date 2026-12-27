import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedAccount } from '../../modules/identity/domain/account.entity.js';
import type { AuthorizationOperation } from '../../modules/identity/domain/authorization-policy.js';

export const REQUIRED_OPERATION_METADATA_KEY = 'orbyze:required_operation';

export const RequireOperation = (operation: AuthorizationOperation) =>
  SetMetadata(REQUIRED_OPERATION_METADATA_KEY, operation);

export interface AuthenticatedHttpRequest {
  headers: Record<string, string | string[] | undefined>;
  method: string;
  requestId?: string;
  authenticatedAccount?: AuthenticatedAccount;
}

export const CurrentAccount = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedAccount => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedHttpRequest>();
    if (!request.authenticatedAccount) {
      throw new Error('CurrentAccount usado sem AuthorizationGuard.');
    }
    return request.authenticatedAccount;
  },
);
