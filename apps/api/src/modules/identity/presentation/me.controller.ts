import { Body, Controller, Get, Inject, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentAccount, RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { GetCurrentProfile } from '../application/get-current-profile.use-case.js';
import { UpdateDisplayName } from '../application/update-display-name.use-case.js';
import type { AuthenticatedAccount } from '../domain/account.entity.js';
import { CurrentUserProfileDto, UpdateDisplayNameRequestDto } from './identity.dto.js';

@ApiTags('Identity')
@Controller('api/v1/me')
export class MeController {
  constructor(
    @Inject(GetCurrentProfile)
    private readonly getCurrentProfileUseCase: GetCurrentProfile,
    @Inject(UpdateDisplayName)
    private readonly updateDisplayNameUseCase: UpdateDisplayName,
  ) {}

  @Get()
  @UseGuards(AuthorizationGuard)
  @RequireOperation('profile:read')
  @ApiOperation({
    operationId: 'getCurrentProfile',
    summary: 'Retorna identidade básica, papéis atuais e estado de verificação da sessão ativa',
  })
  @ApiOkResponse({
    description: 'Perfil da conta autenticada retornado com sucesso.',
    type: CurrentUserProfileDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Nenhuma sessão ativa encontrada.',
    type: ApiErrorResponseDto,
  })
  getProfile(@CurrentAccount() account: AuthenticatedAccount): CurrentUserProfileDto {
    const profile = this.getCurrentProfileUseCase.execute(account);
    return {
      id: profile.id,
      displayName: profile.displayName,
      roles: [...profile.roles],
      emailVerified: profile.emailVerified,
      emailMasked: profile.emailMasked,
    };
  }

  @Patch()
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('profile:update_display_name')
  @ApiOperation({
    operationId: 'updateCurrentDisplayName',
    summary: 'Atualiza apenas o displayName da conta autenticada (ignora campos de permissão)',
  })
  @ApiBody({ type: UpdateDisplayNameRequestDto })
  @ApiOkResponse({
    description: 'Nome de exibição atualizado com sucesso.',
    type: CurrentUserProfileDto,
  })
  @ApiBadRequestResponse({
    description: 'Nome de exibição inválido.',
    type: ApiErrorResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Nenhuma sessão ativa encontrada.',
    type: ApiErrorResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Papel member ausente ou origem bloqueada por CSRF.',
    type: ApiErrorResponseDto,
  })
  async updateDisplayName(
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<CurrentUserProfileDto> {
    // Somente displayName é lido do corpo; qualquer tentativa de enviar role/roles é ignorada.
    const rawDisplayName = rawBody && typeof rawBody === 'object' ? rawBody.displayName : undefined;
    const updated = await this.updateDisplayNameUseCase.execute(account, rawDisplayName);
    return {
      id: updated.id,
      displayName: updated.displayName,
      roles: [...updated.roles],
      emailVerified: updated.emailVerified,
      emailMasked: updated.emailMasked,
    };
  }
}
