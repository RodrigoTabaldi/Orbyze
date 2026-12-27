import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiDomainError } from '../api-error.js';
import {
  AUTH_SESSION_RESOLVER_TOKEN,
  type AuthSessionResolver,
} from '../../modules/identity/application/identity-repository.port.js';
import {
  evaluateAuthorization,
  type AuthorizationOperation,
} from '../../modules/identity/domain/authorization-policy.js';
import {
  REQUIRED_OPERATION_METADATA_KEY,
  type AuthenticatedHttpRequest,
} from './auth.decorators.js';

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(AUTH_SESSION_RESOLVER_TOKEN)
    private readonly sessionResolver: AuthSessionResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const operation = this.reflector.getAllAndOverride<AuthorizationOperation | undefined>(
      REQUIRED_OPERATION_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Negação por padrão: nenhuma rota protegida por este guard passa sem operação explícita.
    if (!operation) {
      throw new ApiDomainError({
        code: 'FORBIDDEN',
        message: 'Operação não autorizada por padrão.',
        statusCode: 403,
      });
    }

    const request = context.switchToHttp().getRequest<AuthenticatedHttpRequest>();
    const account = await this.sessionResolver.resolveFromHeaders(request.headers);
    const decision = evaluateAuthorization(account, operation);

    if (!decision.allowed) {
      throw new ApiDomainError({
        code: decision.code,
        message: decision.message,
        statusCode: decision.statusCode,
      });
    }

    request.authenticatedAccount = account ?? undefined;
    return true;
  }
}
