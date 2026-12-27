export const ALL_USER_ROLES = ['member', 'editor', 'moderator', 'admin'] as const;

export type UserRole = (typeof ALL_USER_ROLES)[number];

export interface AccountIdentity {
  readonly id: string;
  readonly displayName: string;
  readonly roles: readonly UserRole[];
}

export interface AuthenticatedAccount extends AccountIdentity {
  readonly email: string;
  readonly emailVerified: boolean;
}

export interface RoleChangeAuditRecord {
  readonly id: string;
  readonly actorUserId: string | null;
  readonly actorLabel: string;
  readonly targetUserId: string;
  readonly action: string;
  readonly previousRoles: readonly UserRole[];
  readonly newRoles: readonly UserRole[];
  readonly requestId: string | null;
  readonly createdAt: string;
}

const ROLE_ORDER: Record<UserRole, number> = {
  member: 0,
  editor: 1,
  moderator: 2,
  admin: 3,
};

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (ALL_USER_ROLES as readonly string[]).includes(value);
}

/**
 * Combina e ordena papéis de forma explícita e determinística sem duplicatas.
 */
export function normalizeRoles(roles: readonly UserRole[]): UserRole[] {
  const unique = new Set<UserRole>(roles);
  return [...unique].sort((a, b) => ROLE_ORDER[a] - ROLE_ORDER[b]);
}
