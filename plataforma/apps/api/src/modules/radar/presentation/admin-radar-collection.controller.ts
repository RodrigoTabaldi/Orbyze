import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiTooManyRequestsResponse,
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
import { RadarCollectionUseCases } from '../application/radar-collection.use-cases.js';
import {
  ListRadarCollectedItemsResponseDto,
  ListRadarCollectionRunsResponseDto,
  RadarCollectionRunDto,
} from './admin-radar-collection.dto.js';

@ApiTags('Admin Radar')
@Controller('api/v1/admin/radar')
export class AdminRadarCollectionController {
  constructor(
    @Inject(RadarCollectionUseCases)
    private readonly useCases: RadarCollectionUseCases,
  ) {}

  @Post('sources/:id/collect')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_source:write')
  @ApiOperation({
    operationId: 'triggerAdminRadarSourceCollect',
    summary: 'Dispara coleta manual na fila radar.collect para uma fonte aprovada',
  })
  @ApiOkResponse({ type: RadarCollectionRunDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiTooManyRequestsResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async triggerCollect(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarCollectionRunDto> {
    return (await this.useCases.triggerManualCollection(id, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarCollectionRunDto;
  }

  @Get('runs')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('radar_source:read')
  @ApiOperation({
    operationId: 'listAdminRadarCollectionRuns',
    summary: 'Lista histórico de execuções de coleta do Radar',
  })
  @ApiQuery({ name: 'sourceId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiOkResponse({ type: ListRadarCollectionRunsResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async listRuns(
    @Query() rawQuery: Record<string, unknown>,
  ): Promise<ListRadarCollectionRunsResponseDto> {
    const items = await this.useCases.listRuns(rawQuery);
    return { items: items as unknown as RadarCollectionRunDto[] };
  }

  @Post('runs/:runId/reprocess')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_source:write')
  @ApiOperation({
    operationId: 'reprocessAdminRadarCollectionRun',
    summary: 'Reprocessa com segurança uma execução de coleta falha ou ignorada',
  })
  @ApiOkResponse({ type: RadarCollectionRunDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiTooManyRequestsResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async reprocessRun(
    @Param('runId') runId: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarCollectionRunDto> {
    return (await this.useCases.reprocessRun(runId, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarCollectionRunDto;
  }

  @Get('items')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('radar_source:read')
  @ApiOperation({
    operationId: 'listAdminRadarCollectedItems',
    summary: 'Lista pautas brutas coletadas (sempre não publicadas na etapa de coleta)',
  })
  @ApiQuery({ name: 'sourceId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiOkResponse({ type: ListRadarCollectedItemsResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async listItems(
    @Query() rawQuery: Record<string, unknown>,
  ): Promise<ListRadarCollectedItemsResponseDto> {
    const items = await this.useCases.listCollectedItems(rawQuery);
    return { items: items as unknown as ListRadarCollectedItemsResponseDto['items'] };
  }
}
