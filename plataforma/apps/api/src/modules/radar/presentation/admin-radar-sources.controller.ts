import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import {
  CurrentAccount,
  RequireOperation,
  type AuthenticatedHttpRequest,
} from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import { RadarSourceUseCases } from '../application/radar-source.use-cases.js';
import {
  CreateRadarSourceRequestDto,
  ListRadarSourcesResponseDto,
  RadarSourceDetailResponseDto,
  RadarSourcePolicyResponseDto,
  RadarSourceTransitionRequestDto,
  UpdateRadarSourceRequestDto,
} from './admin-radar-sources.dto.js';

@ApiTags('Admin Radar')
@Controller('api/v1/admin/radar/sources')
export class AdminRadarSourcesController {
  constructor(
    @Inject(RadarSourceUseCases)
    private readonly useCases: RadarSourceUseCases,
  ) {}

  @Get()
  @UseGuards(AuthorizationGuard)
  @RequireOperation('radar_source:read')
  @ApiOperation({
    operationId: 'listAdminRadarSources',
    summary: 'Lista fontes cadastradas do Radar com filtros e capacidade atual',
  })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'category', required: false, type: String })
  @ApiQuery({ name: 'independence', required: false, type: String })
  @ApiQuery({ name: 'includeDemo', required: false, type: Boolean })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiOkResponse({ type: ListRadarSourcesResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async listSources(
    @Query() rawQuery: Record<string, unknown>,
  ): Promise<ListRadarSourcesResponseDto> {
    return (await this.useCases.listSources(rawQuery)) as unknown as ListRadarSourcesResponseDto;
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_source:write')
  @ApiOperation({
    operationId: 'createAdminRadarSource',
    summary: 'Cadastra uma nova fonte do Radar em rascunho (nunca aprovada automaticamente)',
  })
  @ApiBody({ type: CreateRadarSourceRequestDto })
  @ApiCreatedResponse({ type: RadarSourceDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async createSource(
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<RadarSourceDetailResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.useCases.createSource(body, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarSourceDetailResponseDto;
  }

  @Get(':id')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('radar_source:read')
  @ApiOperation({
    operationId: 'getAdminRadarSourceDetail',
    summary: 'Consulta detalhes, permissões efetivas e histórico de governança da fonte',
  })
  @ApiOkResponse({ type: RadarSourceDetailResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async getSourceDetail(@Param('id') id: string): Promise<RadarSourceDetailResponseDto> {
    return (await this.useCases.getSourceDetail(id)) as unknown as RadarSourceDetailResponseDto;
  }

  @Get(':id/policy')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('radar_source:read')
  @ApiOperation({
    operationId: 'getAdminRadarSourcePolicy',
    summary: 'Consulta a política de direitos e permissões efetivas por finalidade da fonte',
  })
  @ApiOkResponse({ type: RadarSourcePolicyResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async getSourcePolicy(@Param('id') id: string): Promise<RadarSourcePolicyResponseDto> {
    return (await this.useCases.getSourcePolicy(id)) as unknown as RadarSourcePolicyResponseDto;
  }

  @Patch(':id')
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_source:write')
  @ApiOperation({
    operationId: 'updateAdminRadarSource',
    summary: 'Atualiza metadados, endpoints aprovados e política de direitos de uma fonte',
  })
  @ApiBody({ type: UpdateRadarSourceRequestDto })
  @ApiOkResponse({ type: RadarSourceDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async updateSource(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<RadarSourceDetailResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.useCases.updateSource(id, body, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarSourceDetailResponseDto;
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_source:approve')
  @ApiOperation({
    operationId: 'approveAdminRadarSource',
    summary: 'Aprova uma fonte verificada para coleta após validar direitos e endpoints',
  })
  @ApiBody({ type: RadarSourceTransitionRequestDto, required: false })
  @ApiOkResponse({ type: RadarSourceDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async approveSource(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<RadarSourceDetailResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.useCases.transitionSourceStatus(id, 'APPROVE', body, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarSourceDetailResponseDto;
  }

  @Post(':id/pause')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_source:approve')
  @ApiOperation({
    operationId: 'pauseAdminRadarSource',
    summary: 'Pausa temporariamente uma fonte aprovada com motivo obrigatório',
  })
  @ApiBody({ type: RadarSourceTransitionRequestDto })
  @ApiOkResponse({ type: RadarSourceDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async pauseSource(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<RadarSourceDetailResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.useCases.transitionSourceStatus(id, 'PAUSE', body, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarSourceDetailResponseDto;
  }

  @Post(':id/resume')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_source:approve')
  @ApiOperation({
    operationId: 'resumeAdminRadarSource',
    summary: 'Retoma uma fonte pausada após revalidar requisitos de aprovação',
  })
  @ApiBody({ type: RadarSourceTransitionRequestDto, required: false })
  @ApiOkResponse({ type: RadarSourceDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async resumeSource(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<RadarSourceDetailResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.useCases.transitionSourceStatus(id, 'RESUME', body, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarSourceDetailResponseDto;
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_source:approve')
  @ApiOperation({
    operationId: 'archiveAdminRadarSource',
    summary: 'Arquiva uma fonte do Radar com motivo obrigatório',
  })
  @ApiBody({ type: RadarSourceTransitionRequestDto })
  @ApiOkResponse({ type: RadarSourceDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async archiveSource(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<RadarSourceDetailResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.useCases.transitionSourceStatus(id, 'ARCHIVE', body, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarSourceDetailResponseDto;
  }

  @Post(':id/restore-draft')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_source:write')
  @ApiOperation({
    operationId: 'restoreAdminRadarSourceDraft',
    summary: 'Restaura uma fonte arquivada para rascunho para nova verificação',
  })
  @ApiBody({ type: RadarSourceTransitionRequestDto, required: false })
  @ApiOkResponse({ type: RadarSourceDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async restoreDraft(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<RadarSourceDetailResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.useCases.transitionSourceStatus(id, 'RESTORE_DRAFT', body, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarSourceDetailResponseDto;
  }
}
