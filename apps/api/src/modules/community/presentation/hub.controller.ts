import { Controller, Get, Inject, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ApiDomainError } from '../../../common/api-error.js';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import {
  DEFAULT_HUB_DISCUSSIONS_LIMIT,
  ListHubDiscussions,
  MAX_HUB_DISCUSSIONS_LIMIT,
} from '../application/list-hub-discussions.use-case.js';
import { HubDiscussionsResponseDto } from './community.dto.js';

@ApiTags('Hub')
@Controller('api/v1/hub')
export class HubController {
  constructor(
    @Inject(ListHubDiscussions)
    private readonly listHubDiscussionsUseCase: ListHubDiscussions,
  ) {}

  @Get('discussions')
  @ApiOperation({
    operationId: 'listHubDiscussions',
    summary: 'Lista paginada de discussões do Hub ancoradas em artigos publicados do Radar',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 12,
    description: 'Quantidade de discussões por página (1 a 50).',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    type: String,
    description: 'Cursor opaco retornado pela página anterior.',
  })
  @ApiOkResponse({
    description: 'Discussões retornadas com sucesso.',
    type: HubDiscussionsResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Parâmetro limit ou cursor inválido.',
    type: ApiErrorResponseDto,
  })
  async listDiscussions(
    @Query('limit') rawLimit?: string,
    @Query('cursor') cursor?: string,
  ): Promise<HubDiscussionsResponseDto> {
    let limit = DEFAULT_HUB_DISCUSSIONS_LIMIT;
    if (rawLimit !== undefined && rawLimit !== '') {
      if (!/^\d+$/.test(rawLimit.trim())) {
        throw new ApiDomainError({
          code: 'INVALID_QUERY',
          message: `Use um número inteiro de 1 a ${MAX_HUB_DISCUSSIONS_LIMIT} em limit.`,
          statusCode: 400,
          details: [{ field: 'limit', message: `Use de 1 a ${MAX_HUB_DISCUSSIONS_LIMIT}.` }],
        });
      }
      const parsed = Number.parseInt(rawLimit.trim(), 10);
      if (parsed < 1 || parsed > MAX_HUB_DISCUSSIONS_LIMIT) {
        throw new ApiDomainError({
          code: 'INVALID_QUERY',
          message: `Use um número inteiro de 1 a ${MAX_HUB_DISCUSSIONS_LIMIT} em limit.`,
          statusCode: 400,
          details: [{ field: 'limit', message: `Use de 1 a ${MAX_HUB_DISCUSSIONS_LIMIT}.` }],
        });
      }
      limit = parsed;
    }

    const res = await this.listHubDiscussionsUseCase.execute({
      limit,
      cursor: cursor?.trim() || null,
    });
    return {
      items: res.items.map((item) => ({ ...item })),
      nextCursor: res.nextCursor,
    };
  }
}
