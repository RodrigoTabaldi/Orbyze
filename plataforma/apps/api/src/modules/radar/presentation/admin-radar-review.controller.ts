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
import { RadarEditorialReviewUseCases } from '../application/radar-editorial-review.use-cases.js';
import {
  CorrectRadarPitchRequestDto,
  ListRadarPitchesResponseDto,
  PublishRadarPitchRequestDto,
  RadarPitchDetailResponseDto,
  RadarPitchReasonRequestDto,
  SaveRadarPitchDraftRequestDto,
} from './admin-radar-review.dto.js';

@ApiTags('Admin Radar')
@Controller('api/v1/admin/radar/pitches')
export class AdminRadarReviewController {
  constructor(
    @Inject(RadarEditorialReviewUseCases)
    private readonly useCases: RadarEditorialReviewUseCases,
  ) {}

  @Get()
  @UseGuards(AuthorizationGuard)
  @RequireOperation('editorial:read')
  @ApiOperation({
    operationId: 'listAdminRadarPitches',
    summary: 'Lista pautas do Radar para revisão editorial (nunca expõe rascunhos publicamente)',
  })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'sourceId', required: false, type: String })
  @ApiQuery({ name: 'aiUsed', required: false, type: Boolean })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiOkResponse({ type: ListRadarPitchesResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async listPitches(
    @Query() rawQuery: Record<string, unknown>,
  ): Promise<ListRadarPitchesResponseDto> {
    const items = await this.useCases.listPitches(rawQuery);
    return { items: items as unknown as ListRadarPitchesResponseDto['items'] };
  }

  @Get(':id')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('editorial:read')
  @ApiOperation({
    operationId: 'getAdminRadarPitchDetail',
    summary:
      'Inspeciona origens, direitos, agrupamento, pontuação, evidências, uso de IA e histórico da pauta',
  })
  @ApiOkResponse({ type: RadarPitchDetailResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async getPitchDetail(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarPitchDetailResponseDto> {
    const detail = await this.useCases.getPitchDetail(id, {
      userId: account.id,
      displayName: account.displayName,
      requestId: req.requestId ?? null,
    });
    return detail as unknown as RadarPitchDetailResponseDto;
  }

  @Patch(':id')
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:write')
  @ApiOperation({
    operationId: 'saveAdminRadarPitchDraft',
    summary: 'Edita título, síntese, texto e evidências da pauta sem publicar',
  })
  @ApiBody({ type: SaveRadarPitchDraftRequestDto })
  @ApiOkResponse({ type: RadarPitchDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async saveDraft(
    @Param('id') id: string,
    @Body() rawBody: Record<string, unknown> | undefined,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarPitchDetailResponseDto> {
    const detail = await this.useCases.saveDraft(id, rawBody ?? {}, {
      userId: account.id,
      displayName: account.displayName,
      requestId: req.requestId ?? null,
    });
    return detail as unknown as RadarPitchDetailResponseDto;
  }

  @Post(':id/request-reporting')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:write')
  @ApiOperation({
    operationId: 'requestAdminRadarPitchReporting',
    summary: 'Solicita apuração adicional para a pauta com justificativa auditada',
  })
  @ApiBody({ type: RadarPitchReasonRequestDto })
  @ApiOkResponse({ type: RadarPitchDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async requestReporting(
    @Param('id') id: string,
    @Body() rawBody: Record<string, unknown> | undefined,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarPitchDetailResponseDto> {
    const detail = await this.useCases.requestReporting(id, rawBody ?? {}, {
      userId: account.id,
      displayName: account.displayName,
      requestId: req.requestId ?? null,
    });
    return detail as unknown as RadarPitchDetailResponseDto;
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:write')
  @ApiOperation({
    operationId: 'rejectAdminRadarPitch',
    summary: 'Rejeita a pauta com justificativa obrigatória e histórico',
  })
  @ApiBody({ type: RadarPitchReasonRequestDto })
  @ApiOkResponse({ type: RadarPitchDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async rejectPitch(
    @Param('id') id: string,
    @Body() rawBody: Record<string, unknown> | undefined,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarPitchDetailResponseDto> {
    const detail = await this.useCases.rejectPitch(id, rawBody ?? {}, {
      userId: account.id,
      displayName: account.displayName,
      requestId: req.requestId ?? null,
    });
    return detail as unknown as RadarPitchDetailResponseDto;
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:write')
  @ApiOperation({
    operationId: 'approveAdminRadarPitch',
    summary: 'Aprova a pauta após verificação de direitos e evidências, criando rascunho de artigo',
  })
  @ApiBody({ type: SaveRadarPitchDraftRequestDto })
  @ApiOkResponse({ type: RadarPitchDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async approvePitch(
    @Param('id') id: string,
    @Body() rawBody: Record<string, unknown> | undefined,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarPitchDetailResponseDto> {
    const detail = await this.useCases.approvePitch(id, rawBody ?? {}, {
      userId: account.id,
      displayName: account.displayName,
      requestId: req.requestId ?? null,
    });
    return detail as unknown as RadarPitchDetailResponseDto;
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:publish')
  @ApiOperation({
    operationId: 'publishAdminRadarPitch',
    summary: 'Publica pauta aprovada por humano no sistema editorial com revalidação de cache',
  })
  @ApiBody({ type: PublishRadarPitchRequestDto })
  @ApiOkResponse({ type: RadarPitchDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async publishPitch(
    @Param('id') id: string,
    @Body() rawBody: Record<string, unknown> | undefined,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarPitchDetailResponseDto> {
    const detail = await this.useCases.publishPitch(id, rawBody ?? {}, {
      userId: account.id,
      displayName: account.displayName,
      requestId: req.requestId ?? null,
    });
    return detail as unknown as RadarPitchDetailResponseDto;
  }

  @Post(':id/correct')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:publish')
  @ApiOperation({
    operationId: 'correctAdminRadarPitch',
    summary: 'Publica nova revisão corrigida de notícia do Radar com justificativa e histórico',
  })
  @ApiBody({ type: CorrectRadarPitchRequestDto })
  @ApiOkResponse({ type: RadarPitchDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async correctPitch(
    @Param('id') id: string,
    @Body() rawBody: Record<string, unknown> | undefined,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarPitchDetailResponseDto> {
    const detail = await this.useCases.correctPublishedPitch(id, rawBody ?? {}, {
      userId: account.id,
      displayName: account.displayName,
      requestId: req.requestId ?? null,
    });
    return detail as unknown as RadarPitchDetailResponseDto;
  }

  @Post(':id/withdraw')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:archive')
  @ApiOperation({
    operationId: 'withdrawAdminRadarPitch',
    summary:
      'Retira ou arquiva notícia do Radar com justificativa, removendo da exibição pública e cache',
  })
  @ApiBody({ type: RadarPitchReasonRequestDto })
  @ApiOkResponse({ type: RadarPitchDetailResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async withdrawPitch(
    @Param('id') id: string,
    @Body() rawBody: Record<string, unknown> | undefined,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarPitchDetailResponseDto> {
    const detail = await this.useCases.withdrawPitch(id, rawBody ?? {}, {
      userId: account.id,
      displayName: account.displayName,
      requestId: req.requestId ?? null,
    });
    return detail as unknown as RadarPitchDetailResponseDto;
  }
}
