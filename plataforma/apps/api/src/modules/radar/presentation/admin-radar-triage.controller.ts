import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { RadarTriageUseCases } from '../application/radar-triage.use-cases.js';
import type { RadarTriageDecision } from '../domain/radar-triage.entity.js';
import {
  ListRadarClustersResponseDto,
  ListRadarTriagesResponseDto,
  MergeTriageClustersDto,
  MoveTriageClusterDto,
  OverrideTriageDecisionDto,
  RadarEventClusterDto,
  RadarScoringConfigDto,
  RadarTriageBatchSummaryDto,
  RadarTriageContextDto,
  RunRadarTriageDto,
  SplitTriageClusterDto,
  UpdateRadarScoringConfigDto,
} from './admin-radar-triage.dto.js';

@ApiTags('Admin Radar')
@Controller('api/v1/admin/radar/triage')
export class AdminRadarTriageController {
  constructor(
    @Inject(RadarTriageUseCases)
    private readonly useCases: RadarTriageUseCases,
  ) {}

  @Get('config')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('radar_triage:read')
  @ApiOperation({
    operationId: 'getAdminRadarTriageConfig',
    summary: 'Consulta a configuração ativa de critérios e pesos da triagem do Radar',
  })
  @ApiOkResponse({ type: RadarScoringConfigDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async getConfig(): Promise<RadarScoringConfigDto> {
    return (await this.useCases.getActiveScoringConfig()) as unknown as RadarScoringConfigDto;
  }

  @Put('config')
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_triage:write')
  @ApiOperation({
    operationId: 'updateAdminRadarTriageConfig',
    summary: 'Atualiza a configuração versionada de pesos e limiares da triagem do Radar',
  })
  @ApiOkResponse({ type: RadarScoringConfigDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async updateConfig(
    @Body() body: UpdateRadarScoringConfigDto,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarScoringConfigDto> {
    return (await this.useCases.updateScoringConfig(body, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarScoringConfigDto;
  }

  @Post('run')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_triage:write')
  @ApiOperation({
    operationId: 'runAdminRadarTriage',
    summary: 'Executa triagem, deduplicação, agrupamento, pontuação e preparação opcional por IA',
  })
  @ApiOkResponse({ type: RadarTriageBatchSummaryDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async runTriage(
    @Body() body: RunRadarTriageDto,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarTriageBatchSummaryDto> {
    return (await this.useCases.triageCollectedItems({
      itemIds: body.itemIds,
      sourceId: body.sourceId,
      onlyUntriaged: body.onlyUntriaged,
      limit: body.limit,
      enableAi: body.enableAi,
      actorUserId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarTriageBatchSummaryDto;
  }

  @Get('items')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('radar_triage:read')
  @ApiOperation({
    operationId: 'listAdminRadarTriages',
    summary: 'Lista pautas triadas ordenadas por pontuação explicável e desempate determinístico',
  })
  @ApiQuery({ name: 'decision', required: false, type: String })
  @ApiQuery({ name: 'clusterId', required: false, type: String })
  @ApiQuery({ name: 'topic', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiOkResponse({ type: ListRadarTriagesResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async listTriages(
    @Query('decision') decision?: RadarTriageDecision,
    @Query('clusterId') clusterId?: string,
    @Query('topic') topic?: string,
    @Query('limit') limit?: string,
  ): Promise<ListRadarTriagesResponseDto> {
    const parsedLimit = limit ? Number.parseInt(limit, 10) : undefined;
    const items = await this.useCases.listTriages({
      decision,
      clusterId,
      topic,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    });
    return { items: items as unknown as RadarTriageContextDto[] };
  }

  @Get('items/:itemId')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('radar_triage:read')
  @ApiOperation({
    operationId: 'getAdminRadarTriageByItem',
    summary: 'Consulta o resultado detalhado da triagem de uma pauta coletada',
  })
  @ApiOkResponse({ type: RadarTriageContextDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async getByItemId(@Param('itemId') itemId: string): Promise<RadarTriageContextDto> {
    return (await this.useCases.getTriageByItemId(itemId)) as unknown as RadarTriageContextDto;
  }

  @Get('clusters')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('radar_triage:read')
  @ApiOperation({
    operationId: 'listAdminRadarClusters',
    summary: 'Lista agrupamentos de acontecimentos identificados na triagem do Radar',
  })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiOkResponse({ type: ListRadarClustersResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async listClusters(@Query('limit') limit?: string): Promise<ListRadarClustersResponseDto> {
    const parsedLimit = limit ? Number.parseInt(limit, 10) : undefined;
    const items = await this.useCases.listClusters({
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    });
    return { items: items as unknown as RadarEventClusterDto[] };
  }

  @Post('items/:itemId/move-cluster')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_triage:write')
  @ApiOperation({
    operationId: 'moveAdminRadarTriageCluster',
    summary: 'Move uma pauta para outro agrupamento com justificativa e auditoria',
  })
  @ApiOkResponse({ type: RadarTriageContextDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async moveCluster(
    @Param('itemId') itemId: string,
    @Body() body: MoveTriageClusterDto,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarTriageContextDto> {
    return (await this.useCases.moveItemToCluster(itemId, body.targetClusterId, body.reason, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarTriageContextDto;
  }

  @Post('items/:itemId/split-cluster')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_triage:write')
  @ApiOperation({
    operationId: 'splitAdminRadarTriageCluster',
    summary: 'Separa uma pauta em um novo agrupamento com justificativa e auditoria',
  })
  @ApiOkResponse({ type: RadarTriageContextDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async splitCluster(
    @Param('itemId') itemId: string,
    @Body() body: SplitTriageClusterDto,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarTriageContextDto> {
    return (await this.useCases.splitItemToNewCluster(itemId, body.reason, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarTriageContextDto;
  }

  @Post('clusters/merge')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_triage:write')
  @ApiOperation({
    operationId: 'mergeAdminRadarTriageClusters',
    summary: 'Une dois agrupamentos de acontecimentos com justificativa e auditoria',
  })
  @ApiOkResponse({ type: RadarEventClusterDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async mergeClusters(
    @Body() body: MergeTriageClustersDto,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarEventClusterDto> {
    return (await this.useCases.mergeClusters(
      body.sourceClusterId,
      body.targetClusterId,
      body.reason,
      {
        userId: account.id,
        requestId: req.requestId ?? null,
      },
    )) as unknown as RadarEventClusterDto;
  }

  @Post('items/:itemId/override-decision')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('radar_triage:write')
  @ApiOperation({
    operationId: 'overrideAdminRadarTriageDecision',
    summary: 'Sobrescreve manualmente a decisão de triagem com justificativa e auditoria',
  })
  @ApiOkResponse({ type: RadarTriageContextDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async overrideDecision(
    @Param('itemId') itemId: string,
    @Body() body: OverrideTriageDecisionDto,
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: AuthenticatedHttpRequest,
  ): Promise<RadarTriageContextDto> {
    return (await this.useCases.overrideDecision(itemId, body.decision, body.reason, {
      userId: account.id,
      requestId: req.requestId ?? null,
    })) as unknown as RadarTriageContextDto;
  }
}
