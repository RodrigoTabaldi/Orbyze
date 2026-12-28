import { Controller, Get, Inject, Param } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { GetPublishedGuideBySlug } from '../application/get-published-guide-by-slug.use-case.js';
import { ListPublishedGuides } from '../application/list-published-guides.use-case.js';
import {
  ApiErrorResponseDto,
  GuideDetailResponseDto,
  ListPublishedGuidesResponseDto,
} from './learning.dto.js';

@ApiTags('Academy')
@Controller('api/v1/guides')
export class GuidesController {
  constructor(
    @Inject(ListPublishedGuides)
    private readonly listPublishedGuidesUseCase: ListPublishedGuides,
    @Inject(GetPublishedGuideBySlug)
    private readonly getPublishedGuideBySlugUseCase: GetPublishedGuideBySlug,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listPublishedGuides',
    summary: 'Lista os guias publicados da Orbyze Academy',
    description:
      'Retorna os guias curtos publicados com objetivo, público, duração, resultado observável, revisão e vínculos com o Atlas. Leitura livre sem exigir cadastro.',
  })
  @ApiOkResponse({
    description: 'Lista de guias publicados retornada com sucesso.',
    type: ListPublishedGuidesResponseDto,
  })
  async listGuides(): Promise<ListPublishedGuidesResponseDto> {
    const items = await this.listPublishedGuidesUseCase.execute();
    return {
      items: items.map((item) => ({
        ...item,
        concepts: [...item.concepts],
      })),
    };
  }

  @Get(':slug')
  @ApiOperation({
    operationId: 'getPublishedGuideBySlug',
    summary: 'Obtém um guia publicado da Orbyze Academy pelo slug',
    description:
      'Retorna título, objetivo, público, duração, pré-requisito, aulas ordenadas, revisão, conceitos vinculados e referências públicas dos exercícios (sem gabarito privado).',
  })
  @ApiParam({
    name: 'slug',
    type: String,
    example: 'trabalho',
    description: 'Slug único do guia publicado (estudos, trabalho ou desenvolvimento).',
  })
  @ApiOkResponse({
    description: 'Detalhe completo do guia publicado.',
    type: GuideDetailResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Guia não encontrado ou não publicado (GUIDE_NOT_FOUND).',
    type: ApiErrorResponseDto,
  })
  async getGuideBySlug(@Param('slug') slug: string): Promise<GuideDetailResponseDto> {
    const detail = await this.getPublishedGuideBySlugUseCase.execute(slug);
    return {
      ...detail,
      concepts: [...detail.concepts],
      lessons: detail.lessons.map((lesson) => ({ ...lesson })),
      exercises: detail.exercises.map((exercise) => ({
        ...exercise,
        options: [...exercise.options],
      })),
    };
  }
}
