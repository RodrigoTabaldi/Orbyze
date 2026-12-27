import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ApiDomainError } from '../../../common/api-error.js';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { GetConceptBySlug } from '../application/get-concept-by-slug.use-case.js';
import { GetConceptGraph } from '../application/get-concept-graph.use-case.js';
import { ConceptDetailResponseDto, ConceptGraphResponseDto } from './concepts.dto.js';

@ApiTags('Atlas')
@Controller('api/v1/concepts')
export class ConceptsController {
  constructor(
    @Inject(GetConceptGraph)
    private readonly getConceptGraphUseCase: GetConceptGraph,
    @Inject(GetConceptBySlug)
    private readonly getConceptBySlugUseCase: GetConceptBySlug,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'getConceptGraph',
    summary: 'Obter o mapa resumido de conceitos publicados do Orbyze Atlas',
    description:
      'Retorna apenas nós publicados e arestas com ambas as pontas visíveis, sem carregar todos os corpos de texto. Suporta expansão limitada a até 2 saltos e busca por sinônimo.',
  })
  @ApiQuery({
    name: 'view',
    required: false,
    enum: ['graph'],
    description: 'Modo de visualização resumido do grafo (padrão: graph).',
    example: 'graph',
  })
  @ApiQuery({
    name: 'focus',
    required: false,
    type: String,
    description: 'Slug opcional de conceito central para expandir vizinhos até depth saltos.',
    example: 'contexto',
  })
  @ApiQuery({
    name: 'depth',
    required: false,
    type: Number,
    description: 'Profundidade máxima de expansão a partir de focus (1 ou 2).',
    example: 2,
  })
  @ApiQuery({
    name: 'q',
    required: false,
    type: String,
    description: 'Busca opcional por nome ou sinônimo normalizado (ex.: geração aumentada, RAG).',
    example: 'geração aumentada',
  })
  @ApiOkResponse({
    description: 'Grafo resumido de conceitos publicados.',
    type: ConceptGraphResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Parâmetro de consulta inválido.',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Conceito de foco não encontrado.',
    type: ApiErrorResponseDto,
  })
  async listGraph(
    @Query('view') view?: string,
    @Query('focus') focus?: string,
    @Query('depth') rawDepth?: string,
    @Query('q') query?: string,
  ): Promise<ConceptGraphResponseDto> {
    if (view !== undefined && view !== '' && view !== 'graph') {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'Use view=graph para consultar o mapa resumido de conceitos.',
        statusCode: 400,
        details: [{ field: 'view', message: 'Valor suportado: graph.' }],
      });
    }

    let depth: number | null = null;
    if (rawDepth !== undefined && rawDepth.trim() !== '') {
      if (!/^-?\d+$/.test(rawDepth.trim())) {
        throw new ApiDomainError({
          code: 'INVALID_QUERY',
          message: 'A profundidade de expansão deve ser 1 ou 2 saltos.',
          statusCode: 400,
          details: [{ field: 'depth', message: 'Use 1 ou 2.' }],
        });
      }
      depth = Number.parseInt(rawDepth.trim(), 10);
    }

    return this.getConceptGraphUseCase.execute({
      focus: focus?.trim() || null,
      depth,
      query: query?.trim() || null,
    });
  }

  @Get(':slug')
  @ApiOperation({
    operationId: 'getConceptBySlug',
    summary: 'Obter o detalhe completo de um conceito publicado do Orbyze Atlas',
    description:
      'Retorna definição simples e por nível, exemplo aplicado, limitações, termos alternativos, pré-requisitos, dependentes, relacionados, artigos do Radar e próximo guia na Academy.',
  })
  @ApiParam({
    name: 'slug',
    type: String,
    example: 'contexto',
    description: 'Slug estável do conceito publicado.',
  })
  @ApiOkResponse({
    description: 'Detalhe completo do conceito publicado.',
    type: ConceptDetailResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Conceito não encontrado ou não publicado.',
    type: ApiErrorResponseDto,
  })
  async getBySlug(@Param('slug') slug: string): Promise<ConceptDetailResponseDto> {
    const detail = await this.getConceptBySlugUseCase.execute(slug);
    return {
      ...detail,
      ragPipeline: [...detail.ragPipeline],
    };
  }
}
