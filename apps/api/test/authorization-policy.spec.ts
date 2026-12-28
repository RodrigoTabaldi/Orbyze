import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiDomainError } from '../src/common/api-error.js';
import {
  REQUIRED_OPERATION_METADATA_KEY,
  type AuthenticatedHttpRequest,
} from '../src/common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../src/common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../src/common/auth/csrf-origin.guard.js';
import type { AuthSessionResolver } from '../src/modules/identity/application/identity-repository.port.js';
import {
  normalizeRoles,
  type AuthenticatedAccount,
} from '../src/modules/identity/domain/account.entity.js';
import { evaluateAuthorization } from '../src/modules/identity/domain/authorization-policy.js';
import {
  maskEmail,
  sanitizeReturnUrl,
  validateDisplayName,
} from '../src/modules/identity/domain/security-helpers.js';

function createMockExecutionContext(request: AuthenticatedHttpRequest): ExecutionContext {
  return {
    getHandler: () => (() => undefined) as unknown as ReturnType<ExecutionContext['getHandler']>,
    getClass: () => class MockController {} as ReturnType<ExecutionContext['getClass']>,
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('Política central de autorização e utilitários de segurança (domínio puro)', () => {
  const verifiedMember: AuthenticatedAccount = {
    id: 'usr_member',
    displayName: 'Ana Membro',
    email: 'ana@exemplo.com',
    emailVerified: true,
    roles: ['member'],
  };

  const unverifiedEditor: AuthenticatedAccount = {
    id: 'usr_editor_unverified',
    displayName: 'Bruno Editor',
    email: 'bruno@exemplo.com',
    emailVerified: false,
    roles: ['member', 'editor'],
  };

  const verifiedEditor: AuthenticatedAccount = {
    ...unverifiedEditor,
    emailVerified: true,
  };

  const verifiedModerator: AuthenticatedAccount = {
    id: 'usr_mod',
    displayName: 'Clara Mod',
    email: 'clara@exemplo.com',
    emailVerified: true,
    roles: ['member', 'moderator'],
  };

  const verifiedAdmin: AuthenticatedAccount = {
    id: 'usr_admin',
    displayName: 'Diego Admin',
    email: 'diego@exemplo.com',
    emailVerified: true,
    roles: ['member', 'admin'],
  };

  it('nega por padrão qualquer operação desconhecida ou sem sessão', () => {
    expect(evaluateAuthorization(verifiedAdmin, 'operacao:desconhecida')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403, code: 'FORBIDDEN' }),
    );
    expect(evaluateAuthorization(null, 'profile:read')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 401, code: 'UNAUTHORIZED' }),
    );
    expect(evaluateAuthorization(null, 'article:create_draft')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 401, code: 'UNAUTHORIZED' }),
    );
  });

  it('exige e-mail confirmado para comentar e para funções administrativas, permitindo perfil próprio antes', () => {
    expect(evaluateAuthorization(unverifiedEditor, 'profile:read')).toEqual({ allowed: true });
    expect(evaluateAuthorization(unverifiedEditor, 'profile:update_display_name')).toEqual({
      allowed: true,
    });
    expect(evaluateAuthorization(unverifiedEditor, 'comment:create')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403, code: 'EMAIL_NOT_VERIFIED' }),
    );
    expect(evaluateAuthorization(unverifiedEditor, 'article:create_draft')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403, code: 'EMAIL_NOT_VERIFIED' }),
    );
  });

  it('aplica estritamente a matriz por papel combinado explícito', () => {
    expect(evaluateAuthorization(verifiedMember, 'comment:create')).toEqual({ allowed: true });
    expect(evaluateAuthorization(verifiedMember, 'comment:edit_own')).toEqual({ allowed: true });
    expect(evaluateAuthorization(verifiedMember, 'report:create')).toEqual({ allowed: true });
    expect(evaluateAuthorization(verifiedMember, 'article:create_draft')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403, code: 'FORBIDDEN' }),
    );
    expect(evaluateAuthorization(verifiedMember, 'report:list')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403, code: 'FORBIDDEN' }),
    );
    expect(evaluateAuthorization(verifiedMember, 'report:resolve')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403, code: 'FORBIDDEN' }),
    );
    expect(evaluateAuthorization(verifiedMember, 'moderation:read_audit')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403, code: 'FORBIDDEN' }),
    );
    expect(evaluateAuthorization(verifiedMember, 'user:replace_roles')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403, code: 'FORBIDDEN' }),
    );

    expect(evaluateAuthorization(verifiedEditor, 'article:create_draft')).toEqual({
      allowed: true,
    });
    expect(evaluateAuthorization(verifiedEditor, 'report:list')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403 }),
    );
    expect(evaluateAuthorization(verifiedEditor, 'report:resolve')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403 }),
    );

    expect(evaluateAuthorization(verifiedModerator, 'report:list')).toEqual({ allowed: true });
    expect(evaluateAuthorization(verifiedModerator, 'report:resolve')).toEqual({ allowed: true });
    expect(evaluateAuthorization(verifiedModerator, 'moderation:read_audit')).toEqual({
      allowed: true,
    });
    expect(evaluateAuthorization(verifiedModerator, 'user:replace_roles')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403 }),
    );

    expect(evaluateAuthorization(verifiedAdmin, 'user:replace_roles')).toEqual({ allowed: true });
    expect(evaluateAuthorization(verifiedAdmin, 'metrics:read_private')).toEqual({ allowed: true });
    // Admin sem papel explícito de editor não recebe editor implicitamente
    expect(evaluateAuthorization(verifiedAdmin, 'article:create_draft')).toEqual(
      expect.objectContaining({ allowed: false, statusCode: 403 }),
    );
  });

  it('normaliza papéis combinados em ordem canônica sem duplicatas', () => {
    expect(normalizeRoles(['admin', 'member', 'editor', 'member'])).toEqual([
      'member',
      'editor',
      'admin',
    ]);
  });

  it('mascara e-mail e sanitiza destinos internos bloqueando open redirects', () => {
    expect(maskEmail('maria.silva@exemplo.com')).toBe('m***a@exemplo.com');
    expect(maskEmail('ab@orbyze.dev')).toBe('a***@orbyze.dev');

    expect(sanitizeReturnUrl('/radar?topic=trabalho#topo')).toBe('/radar?topic=trabalho#topo');
    expect(sanitizeReturnUrl('https://evil.example/roubo')).toBe('/');
    expect(sanitizeReturnUrl('//evil.example/roubo')).toBe('/');
    expect(sanitizeReturnUrl('/\\evil.example')).toBe('/');
    expect(sanitizeReturnUrl('javascript:alert(1)')).toBe('/');
    expect(sanitizeReturnUrl('/entrar')).toBe('/');
    expect(sanitizeReturnUrl('/cadastro?next=/')).toBe('/');
  });

  it('valida displayName com limites de tamanho e caracteres seguros', () => {
    expect(validateDisplayName('  Maria   Silva ')).toEqual({ ok: true, value: 'Maria Silva' });
    expect(validateDisplayName('A').ok).toBe(false);
    expect(validateDisplayName('x'.repeat(81)).ok).toBe(false);
    expect(validateDisplayName('Nome\nInjetado').ok).toBe(false);
  });
});

describe('Guards NestJS (AuthorizationGuard e CsrfOriginGuard)', () => {
  it('AuthorizationGuard nega por padrão quando a rota não declara @RequireOperation', async () => {
    const reflector = {
      getAllAndOverride: () => undefined,
    } as unknown as Reflector;
    const resolver: AuthSessionResolver = {
      resolveFromHeaders: async () => null,
    };

    const guard = new AuthorizationGuard(reflector, resolver);
    const ctx = createMockExecutionContext({ headers: {}, method: 'GET' });

    await expect(guard.canActivate(ctx)).rejects.toThrow(ApiDomainError);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  });

  it('AuthorizationGuard anexa a conta autenticada quando autorizada e bloqueia 401/403 corretamente', async () => {
    const reflector = {
      getAllAndOverride: (key: string) =>
        key === REQUIRED_OPERATION_METADATA_KEY ? 'article:create_draft' : undefined,
    } as unknown as Reflector;

    let currentAccount: AuthenticatedAccount | null = null;
    const resolver: AuthSessionResolver = {
      resolveFromHeaders: async () => currentAccount,
    };
    const guard = new AuthorizationGuard(reflector, resolver);

    // 1. Sem sessão -> 401
    await expect(
      guard.canActivate(createMockExecutionContext({ headers: {}, method: 'POST' })),
    ).rejects.toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });

    // 2. Com editor verificado -> 200 (true)
    currentAccount = {
      id: 'usr_1',
      displayName: 'Editora',
      email: 'ed@exemplo.com',
      emailVerified: true,
      roles: ['member', 'editor'],
    };
    const req: AuthenticatedHttpRequest = {
      headers: { cookie: 'orbyze.session=x' },
      method: 'POST',
    };
    await expect(guard.canActivate(createMockExecutionContext(req))).resolves.toBe(true);
    expect(req.authenticatedAccount?.id).toBe('usr_1');

    // 3. Papel editor revogado na mesma sessão -> 403 imediato
    currentAccount = {
      ...currentAccount,
      roles: ['member'],
    };
    await expect(
      guard.canActivate(
        createMockExecutionContext({ headers: { cookie: 'orbyze.session=x' }, method: 'POST' }),
      ),
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
  });

  it('CsrfOriginGuard permite leitura e origens confiáveis, mas bloqueia escritas cross-origin', () => {
    const guard = new CsrfOriginGuard(['http://127.0.0.1:3000', 'http://localhost:3000']);

    expect(
      guard.canActivate(
        createMockExecutionContext({
          method: 'GET',
          headers: { origin: 'https://evil.example' },
        }),
      ),
    ).toBe(true);

    expect(
      guard.canActivate(
        createMockExecutionContext({
          method: 'PATCH',
          headers: { origin: 'http://127.0.0.1:3000' },
        }),
      ),
    ).toBe(true);

    expect(() =>
      guard.canActivate(
        createMockExecutionContext({
          method: 'PATCH',
          headers: { origin: 'https://evil.example' },
        }),
      ),
    ).toThrow(ApiDomainError);

    expect(() =>
      guard.canActivate(
        createMockExecutionContext({
          method: 'POST',
          headers: { 'sec-fetch-site': 'cross-site' },
        }),
      ),
    ).toThrow(ApiDomainError);
  });
});
