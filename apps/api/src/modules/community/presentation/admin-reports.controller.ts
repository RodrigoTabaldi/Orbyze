import { Controller, Get, Inject, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiDomainError } from '../../../common/api-error.js';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import {
  DEFAULT_REPORTS_LIMIT,
  ListModerationReports,
  MAX_REPORTS_LIMIT,
} from '../application/list-moderation-reports.use-case.js';

export class ModerationReportItemDto {
  @ApiProperty({ type: String, example: 'rep_01J00000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'cmt_01J00000000000000001' })
  commentId!: string;

  @ApiProperty({ type: String, example: 'spam' })
  reason!: string;

  @ApiProperty({
    type: String,
    enum: ['OPEN', 'REVIEWED', 'DISMISSED', 'ACTIONED'],
    example: 'OPEN',
  })
  status!: 'OPEN' | 'REVIEWED' | 'DISMISSED' | 'ACTIONED';

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-27T17:00:00.000Z',
  })
  createdAt!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: null,
  })
  resolvedAt!: string | null;
}

export class ListModerationReportsResponseDto {
  @ApiProperty({ type: () => [ModerationReportItemDto] })
  items!: ModerationReportItemDto[];
}

@ApiTags('Admin Moderation')
@Controller('api/v1/admin/reports')
export class AdminReportsController {
  constructor(
    @Inject(ListModerationReports)
    private readonly listModerationReportsUseCase: ListModerationReports,
  ) {}

  @Get()
  @UseGuards(AuthorizationGuard)
  @RequireOperation('report:list')
  @ApiOperation({
    operationId: 'listModerationReports',
    summary: 'Consulta denúncias da comunidade (requer papel moderator com e-mail confirmado)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 20,
    description: 'Limite de registros (1 a 50, padrão 20).',
  })
  @ApiOkResponse({
    description: 'Lista de denúncias retornada com sucesso.',
    type: ListModerationReportsResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Parâmetro limit inválido.',
    type: ApiErrorResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Sessão ausente.',
    type: ApiErrorResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Requer papel moderator com e-mail confirmado.',
    type: ApiErrorResponseDto,
  })
  async listReports(@Query('limit') rawLimit?: string): Promise<ListModerationReportsResponseDto> {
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
}
