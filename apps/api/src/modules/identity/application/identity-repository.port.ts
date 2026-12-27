import type {
  AuthenticatedAccount,
  RoleChangeAuditRecord,
  UserRole,
} from '../domain/account.entity.js';

export const IDENTITY_REPOSITORY_TOKEN = Symbol('IDENTITY_REPOSITORY_TOKEN');
export const AUTH_SESSION_RESOLVER_TOKEN = Symbol('AUTH_SESSION_RESOLVER_TOKEN');
export const MAIL_SENDER_TOKEN = Symbol('MAIL_SENDER_TOKEN');

export interface ReplaceUserRolesInput {
  readonly actorUserId: string | null;
  readonly actorLabel: string;
  readonly targetUserId: string;
  readonly nextRoles: readonly UserRole[];
  readonly requestId: string | null;
}

export interface ReplaceUserRolesResult {
  readonly account: AuthenticatedAccount;
  readonly audit: RoleChangeAuditRecord;
}

export interface IdentityRepository {
  findAccountById(userId: string): Promise<AuthenticatedAccount | null>;
  updateDisplayName(userId: string, displayName: string): Promise<AuthenticatedAccount | null>;
  replaceUserRoles(input: ReplaceUserRolesInput): Promise<ReplaceUserRolesResult>;
  ensureDefaultMemberSetup(userId: string): Promise<void>;
}

export interface AuthSessionResolver {
  resolveFromHeaders(
    headers: Record<string, string | string[] | undefined>,
  ): Promise<AuthenticatedAccount | null>;
}

export interface OutgoingMailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
  readonly meta?: {
    readonly kind: 'verification' | 'password_reset';
    readonly actionUrl: string;
  };
}

export interface MailSender {
  send(message: OutgoingMailMessage): Promise<void>;
}
