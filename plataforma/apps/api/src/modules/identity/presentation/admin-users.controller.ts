import { Body, Controller, Inject, Param, Put, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  CurrentAccount,
  RequireOperation,
  type AuthenticatedHttpRequest,
} from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { ReplaceUserRoles } from '../application/replace-user-roles.use-case.js';
import type { AuthenticatedAccount } from '../domain/account.entity.js';
import { ReplaceUserRolesRequestDto, ReplaceUserRolesResponseDto } from './identity.dto.js';

@ApiTags('Admin Identity')
@Controller('api/v1/admin/users')
export class AdminUsersController {
  constructor(
    @Inject(ReplaceUserRoles)
    private readonly replaceUserRolesUseCase: ReplaceUserRoles,
  ) {}

  @Put(':id/roles')
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('user:replace_roles')
  @ApiOperation({
    operationId: 'replaceUserRoles',
    summary:
      'Substitui explicitamente os papéis de uma conta com proteção ao último administrador e auditoria',
  })
  @ApiParam({
    name: 'id',
    type: String,
    description: 'Identificador da conta de destino.',
  })
  @ApiBody({ type: ReplaceUserRolesRequestDto })
  @ApiOkResponse({
    description: 'Papéis substituídos e alteração auditada com sucesso.',
    type: ReplaceUserRolesResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Lista de papéis inválida.',
    type: ApiErrorResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Sessão ausente.',
    type: ApiErrorResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Requer papel admin com e-mail confirmado.',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Conta de destino não encontrada.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'Tentativa de remover o último administrador ativo.',
    type: ApiErrorResponseDto,
  })
  async replaceRoles(
    @CurrentAccount() actor: AuthenticatedAccount,
    @Param('id') targetUserId: string,
    @Body() rawBody: Record<string, unknown> | undefined,
    @Req() request: AuthenticatedHttpRequest,
  ): Promise<ReplaceUserRolesResponseDto> {
    const rawRoles = rawBody && typeof rawBody === 'object' ? rawBody.roles : undefined;
    const result = await this.replaceUserRolesUseCase.execute({
      actor,
      targetUserId,
      rawRoles,
      requestId: request.requestId ?? null,
    });

    return {
      id: result.account.id,
      displayName: result.account.displayName,
      roles: [...result.account.roles],
      audit: {
        id: result.audit.id,
        actorUserId: result.audit.actorUserId,
        actorLabel: result.audit.actorLabel,
        targetUserId: result.audit.targetUserId,
        action: result.audit.action,
        previousRoles: [...result.audit.previousRoles],
        newRoles: [...result.audit.newRoles],
        requestId: result.audit.requestId,
        createdAt: result.audit.createdAt,
      },
    };
  }
}
