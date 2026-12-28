import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Optional,
  Param,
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
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiDomainError } from '../../../common/api-error.js';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { CurrentAccount, RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import type { RequestWithContext } from '../../../common/request-context.middleware.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import {
  DEFAULT_REPORTS_LIMIT,
  ListModerationReports,
  MAX_REPORTS_LIMIT,
} from '../application/list-moderation-reports.use-case.js';
import {
  ListModerationActions,
  ListModerationQueue,
  ModerateComment,
  ResolveModerationReport,
} from '../application/moderation.use-cases.js';
import {
  ListModerationActionsResponseDto,
  ListModerationReportsResponseDto,
  ModerateCommentResponseDto,
  ResolveModerationBodyDto,
  ResolveReportResponseDto,
} from './community.dto.js';

export const USE_LEGACY_REPORT_READER_TOKEN = Symbol('USE_LEGACY_REPORT_READER_TOKEN');

@ApiTags('Admin Moderation')
@Controller('api/v1/admin')
export class AdminReportsController {
  constructor(
    @Inject(ListModerationReports)
    private readonly listModerationReportsUseCase: ListModerationReports,
    @Inject(ListModerationQueue)
    private readonly listModerationQueueUseCase: ListModerationQueue,
    @Inject(ResolveModerationReport)
    private readonly resolveModerationReportUseCase: ResolveModerationReport,
    @Inject(ModerateComment)
    private readonly moderateCommentUseCase: ModerateComment,
    @Inject(ListModerationActions)
    private readonly listModerationActionsUseCase: ListModerationActions,
    @Optional()
    @Inject(USE_LEGACY_REPORT_READER_TOKEN)
    private readonly useLegacyReportReader = false,
  ) {}

  @Get('reports')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('report:list')
  @ApiOperation({
    operationId: 'listModerationReports',
    summary: 'Consulta fila privada de denúncias da comunidade (requer papel moderator)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 20,
    description: 'Limite de registros (1 a 50, padrão 20).',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    type: String,
    enum: ['OPEN', 'ALL'],
    example: 'OPEN',
    description: 'Filtra denúncias em aberto (OPEN) ou histórico completo (ALL).',
  })
  @ApiOkResponse({
    description: 'Fila de denúncias retornada com sucesso.',
    type: ListModerationReportsResponseDto,
  })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async listReports(
    @Query('limit') rawLimit?: string,
    @Query('status') rawStatus?: string,
  ): Promise<ListModerationReportsResponseDto> {
    let limit = DEFAULT_REPORTS_LIMIT;
    if (rawLimit !== undefined && rawLimit !== '') {
      if (!/^\d+$/.test(rawLimit.trim())) {
        throw new ApiDomainError({
          code: 'INVALID_QUERY',
          message: 'Use um número inteiro de 1 a 50 em limit.',
          statusCode: 400,
          details: [{ field: 'limit', message: 'Use de 1 a 50.' }],
        });
      }
      const parsed = Number.parseInt(rawLimit.trim(), 10);
      if (parsed < 1 || parsed > MAX_REPORTS_LIMIT) {
        throw new ApiDomainError({
          code: 'INVALID_QUERY',
          message: 'Use um número inteiro de 1 a 50 em limit.',
          statusCode: 400,
          details: [{ field: 'limit', message: 'Use de 1 a 50.' }],
        });
      }
      limit = parsed;
    }

    const status = rawStatus?.trim().toUpperCase() === 'ALL' ? 'ALL' : 'OPEN';

    if (this.useLegacyReportReader) {
      const result = await this.listModerationReportsUseCase.execute(limit);
      return {
        items: result.items.map((item) => ({
          id: item.id,
          commentId: item.commentId,
          reason: item.reason,
          status: item.status,
          createdAt: item.createdAt,
          resolvedAt: item.resolvedAt,
        })),
      };
    }

    const queue = await this.listModerationQueueUseCase.execute({ status, limit });
    return {
      items: queue.items.map((item) => ({ ...item })),
    };
  }

  @Post('reports/:id/resolve')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('report:resolve')
  @ApiOperation({
    operationId: 'resolveModerationReport',
    summary:
      'Decide uma denúncia aberta (keep, hide ou restore) com justificativa e versão otimista',
  })
  @ApiParam({ name: 'id', description: 'ID da denúncia.' })
  @ApiBody({ type: ResolveModerationBodyDto })
  @ApiOkResponse({ type: ResolveReportResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async resolveReport(
    @Param('id') reportId: string,
    @CurrentAccount() moderator: AuthenticatedAccount,
    @Body() body: { action?: unknown; reason?: unknown; version?: unknown },
    @Req() req: RequestWithContext,
  ): Promise<ResolveReportResponseDto> {
    return this.resolveModerationReportUseCase.execute({
      moderator,
      reportId,
      action: body?.action,
      reason: body?.reason,
      version: body?.version,
      requestId: req.requestId ?? null,
    });
  }

  @Post('comments/:id/moderate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('report:resolve')
  @ApiOperation({
    operationId: 'moderateCommentDirectly',
    summary: 'Aplica keep, hide ou restore diretamente sobre um comentário com nova justificativa',
  })
  @ApiParam({ name: 'id', description: 'ID do comentário.' })
  @ApiBody({ type: ResolveModerationBodyDto })
  @ApiOkResponse({ type: ModerateCommentResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async moderateComment(
    @Param('id') commentId: string,
    @CurrentAccount() moderator: AuthenticatedAccount,
    @Body() body: { action?: unknown; reason?: unknown; version?: unknown },
    @Req() req: RequestWithContext,
  ): Promise<ModerateCommentResponseDto> {
    return this.moderateCommentUseCase.execute({
      moderator,
      commentId,
      action: body?.action,
      reason: body?.reason,
      version: body?.version,
      requestId: req.requestId ?? null,
    });
  }

  @Get('moderation-actions')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('moderation:read_audit')
  @ApiOperation({
    operationId: 'listModerationActions',
    summary:
      'Consulta trilha de auditoria das decisões de moderação sem expor corpo nem denunciante',
  })
  @ApiQuery({ name: 'commentId', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiOkResponse({ type: ListModerationActionsResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async listModerationActions(
    @Query('commentId') commentId?: string,
    @Query('limit') rawLimit?: string,
  ): Promise<ListModerationActionsResponseDto> {
    let limit = DEFAULT_REPORTS_LIMIT;
    if (rawLimit !== undefined && rawLimit !== '') {
      if (!/^\d+$/.test(rawLimit.trim())) {
        throw new ApiDomainError({
          code: 'INVALID_QUERY',
          message: 'Use um número inteiro de 1 a 50 em limit.',
          statusCode: 400,
          details: [{ field: 'limit', message: 'Use de 1 a 50.' }],
        });
      }
      const parsed = Number.parseInt(rawLimit.trim(), 10);
      if (parsed < 1 || parsed > MAX_REPORTS_LIMIT) {
        throw new ApiDomainError({
          code: 'INVALID_QUERY',
          message: 'Use um número inteiro de 1 a 50 em limit.',
          statusCode: 400,
          details: [{ field: 'limit', message: 'Use de 1 a 50.' }],
        });
      }
      limit = parsed;
    }

    const res = await this.listModerationActionsUseCase.execute({
      commentId,
      limit,
    });
    return { items: [...res.items] };
  }
}
