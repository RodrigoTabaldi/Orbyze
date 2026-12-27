import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ActorKind, UserRole as PrismaUserRole } from '@prisma/client';
import { ApiDomainError } from '../../../common/api-error.js';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  IdentityRepository,
  ReplaceUserRolesInput,
  ReplaceUserRolesResult,
} from '../application/identity-repository.port.js';
import {
  normalizeRoles,
  type AuthenticatedAccount,
  type UserRole,
} from '../domain/account.entity.js';

const PRISMA_TO_DOMAIN_ROLE: Record<PrismaUserRole, UserRole> = {
  MEMBER: 'member',
  EDITOR: 'editor',
  MODERATOR: 'moderator',
  ADMIN: 'admin',
};

const DOMAIN_TO_PRISMA_ROLE: Record<UserRole, PrismaUserRole> = {
  member: PrismaUserRole.MEMBER,
  editor: PrismaUserRole.EDITOR,
  moderator: PrismaUserRole.MODERATOR,
  admin: PrismaUserRole.ADMIN,
};

function selectPrimaryLegacyRole(roles: readonly UserRole[]): PrismaUserRole {
  if (roles.includes('admin')) return PrismaUserRole.ADMIN;
  if (roles.includes('moderator')) return PrismaUserRole.MODERATOR;
  if (roles.includes('editor')) return PrismaUserRole.EDITOR;
  return PrismaUserRole.MEMBER;
}

@Injectable()
export class PrismaIdentityRepository implements IdentityRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async findAccountById(userId: string): Promise<AuthenticatedAccount | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        role: true,
        roles: {
          select: { role: true },
        },
      },
    });

    if (!user) {
      return null;
    }

    const mappedRoles =
      user.roles.length > 0
        ? normalizeRoles(user.roles.map((r) => PRISMA_TO_DOMAIN_ROLE[r.role]))
        : normalizeRoles([PRISMA_TO_DOMAIN_ROLE[user.role]]);

    return {
      id: user.id,
      displayName: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      roles: mappedRoles,
    };
  }

  async updateDisplayName(
    userId: string,
    displayName: string,
  ): Promise<AuthenticatedAccount | null> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!existing) {
      return null;
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { name: displayName },
    });

    return this.findAccountById(userId);
  }

  async replaceUserRoles(input: ReplaceUserRolesInput): Promise<ReplaceUserRolesResult> {
    const normalizedNext = normalizeRoles(input.nextRoles);
    const nextPrismaRoles = normalizedNext.map((r) => DOMAIN_TO_PRISMA_ROLE[r]);

    return this.prisma.$transaction(async (tx) => {
      // Serializa alterações envolvendo administradores para impedir remoção concorrente do último admin.
      const lockedAdminRows = await tx.$queryRaw<Array<{ user_id: string }>>`
        SELECT "user_id" FROM "user_roles" WHERE "role" = 'ADMIN'::"UserRole" FOR UPDATE
      `;

      const target = await tx.user.findUnique({
        where: { id: input.targetUserId },
        select: {
          id: true,
          name: true,
          email: true,
          emailVerified: true,
          role: true,
          roles: {
            select: { role: true },
          },
        },
      });

      if (!target) {
        throw new ApiDomainError({
          code: 'USER_NOT_FOUND',
          message: 'Conta de destino não encontrada.',
          statusCode: 404,
        });
      }

      const previousRoles =
        target.roles.length > 0
          ? normalizeRoles(target.roles.map((r) => PRISMA_TO_DOMAIN_ROLE[r.role]))
          : normalizeRoles([PRISMA_TO_DOMAIN_ROLE[target.role]]);

      const targetWasAdmin = previousRoles.includes('admin');
      const targetRemainsAdmin = normalizedNext.includes('admin');

      if (targetWasAdmin && !targetRemainsAdmin) {
        const remainingAdmins = lockedAdminRows.filter((row) => row.user_id !== input.targetUserId);
        if (remainingAdmins.length === 0) {
          throw new ApiDomainError({
            code: 'LAST_ADMIN_REQUIRED',
            message:
              'Não é possível remover o papel de administrador da última conta administradora ativa.',
            statusCode: 409,
          });
        }
      }

      await tx.userRoleAssignment.deleteMany({
        where: { userId: input.targetUserId },
      });

      await tx.userRoleAssignment.createMany({
        data: nextPrismaRoles.map((role) => ({
          userId: input.targetUserId,
          role,
          assignedByUserId: input.actorUserId,
        })),
      });

      await tx.user.update({
        where: { id: input.targetUserId },
        data: {
          role: selectPrimaryLegacyRole(normalizedNext),
        },
      });

      const auditId = `aud_${crypto.randomUUID().replace(/-/g, '')}`;
      const previousPrismaRoles = previousRoles.map((r) => DOMAIN_TO_PRISMA_ROLE[r]);

      const auditRow = await tx.auditLog.create({
        data: {
          id: auditId,
          actorUserId: input.actorUserId,
          actorLabel: input.actorLabel,
          targetUserId: input.targetUserId,
          action: 'USER_ROLES_REPLACED',
          previousRoles: previousPrismaRoles,
          newRoles: nextPrismaRoles,
          requestId: input.requestId,
          metadataJson: {
            operation: 'user:replace_roles',
          },
        },
      });

      return {
        account: {
          id: target.id,
          displayName: target.name,
          email: target.email,
          emailVerified: target.emailVerified,
          roles: normalizedNext,
        },
        audit: {
          id: auditRow.id,
          actorUserId: auditRow.actorUserId,
          actorLabel: auditRow.actorLabel,
          targetUserId: auditRow.targetUserId,
          action: auditRow.action,
          previousRoles,
          newRoles: normalizedNext,
          requestId: auditRow.requestId,
          createdAt: auditRow.createdAt.toISOString(),
        },
      };
    });
  }

  async ensureDefaultMemberSetup(userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { role: PrismaUserRole.MEMBER },
      });

      await tx.userRoleAssignment.createMany({
        data: [{ userId, role: PrismaUserRole.MEMBER }],
        skipDuplicates: true,
      });

      const existingActor = await tx.actor.findUnique({
        where: { userId },
        select: { id: true },
      });

      if (!existingActor) {
        await tx.actor.create({
          data: {
            id: `act_acc_${crypto.randomUUID().replace(/-/g, '')}`,
            kind: ActorKind.ACCOUNT,
            userId,
          },
        });
      }
    });
  }
}
