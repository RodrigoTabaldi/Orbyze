import { Controller, Get, Header, Inject, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { SearchPublishedContent } from '../application/search-published-content.use-case.js';
import {
  ApiErrorResponseDto,
  UnifiedSearchQueryDto,
  UnifiedSearchResponseDto,
} from './search.dto.js';

@ApiTags('Search')
@Controller('api/v1/search')
export class SearchController {
  constructor(
    @Inject(SearchPublishedContent)
    private readonly searchPublishedContent: SearchPublishedContent,
  ) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=15, stale-while-revalidate=30')
  @ApiOperation({
    operationId: 'searchPublishedContent',
    summary: 'Busca unificada em conteúdos públicos publicados',
    description:
      'Pesquisa Article, Concept, Guide e Tool publicados com normalização de acentos, sinônimos editoriais e paginação por cursor.',
  })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['all', 'article', 'concept', 'guide', 'tool'],
  })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'cursor', required: false, type: String })
  @ApiOkResponse({
    description: 'Resultados públicos ordenados por relevância.',
    type: UnifiedSearchResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Parâmetros inválidos ou cursor incompatível.',
    type: ApiErrorResponseDto,
  })
  async search(@Query() query: UnifiedSearchQueryDto): Promise<UnifiedSearchResponseDto> {
    const parsedLimit = query.limit !== undefined ? Number.parseInt(query.limit, 10) : undefined;
    return this.searchPublishedContent.execute({
      q: query.q,
      type: query.type,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
      cursor: query.cursor,
    });
  }
}
