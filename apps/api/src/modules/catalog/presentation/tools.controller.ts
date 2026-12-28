import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { ApiDomainError } from '../../../common/api-error.js';
import {
  ComparePublishedTools,
  EstimateToolApiCost,
  GetPublishedToolBySlug,
  ListPublishedTools,
} from '../application/catalog.use-cases.js';
import type { ToolDetailEntity, ToolSummaryEntity } from '../domain/tool.entity.js';
import {
  CompareToolsResponseDto,
  EstimateToolCostRequestDto,
  EstimateToolCostResponseDto,
  ListPublishedToolsResponseDto,
  ToolDetailDto,
  ToolSummaryDto,
} from './tools.dto.js';

function parseBooleanQuery(raw: unknown, field: string): boolean | null {
  if (raw === undefined || raw === '') {
    return null;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  throw new ApiDomainError({
    code: 'INVALID_QUERY',
    message: `Parâmetro "${field}" deve ser "true" ou "false".`,
    statusCode: 400,
    details: [{ field, message: 'Use true ou false.' }],
  });
}

function toSummaryDto(tool: ToolSummaryEntity): ToolSummaryDto {
  return {
    id: tool.id,
    slug: tool.slug,
    name: tool.name,
    summary: tool.summary,
    topic: tool.topic,
    vendor: tool.vendor,
    websiteUrl: tool.websiteUrl,
    pricingModel: tool.pricingModel,
    freeTier: tool.freeTier,
    interfacePortuguese: tool.interfacePortuguese,
    inputPortuguese: tool.inputPortuguese,
    availableInBrazil: tool.availableInBrazil,
    openSource: tool.openSource,
    localExecution: tool.localExecution,
    apiAvailable: tool.apiAvailable,
    exportAvailable: tool.exportAvailable,
    tasks: [...tool.tasks],
    lastVerifiedAt: tool.lastVerifiedAt,
    isFictional: tool.isFictional,
  };
}

function toDetailDto(tool: ToolDetailEntity): ToolDetailDto {
  return {
    ...toSummaryDto(tool),
    useCases: [...tool.useCases],
    exportFormats: [...tool.exportFormats],
    limits: { ...tool.limits },
    knownLimitations: [...tool.knownLimitations],
    example: tool.example,
    pricingDetails: { ...tool.pricingDetails },
    bodyMarkdown: tool.bodyMarkdown,
    editorialOriginNote: tool.editorialOriginNote,
  };
}

@ApiTags('Catalog')
@Controller('api/v1/tools')
export class ToolsController {
  constructor(
    @Inject(ListPublishedTools)
    private readonly listToolsUseCase: ListPublishedTools,
    @Inject(GetPublishedToolBySlug)
    private readonly getToolUseCase: GetPublishedToolBySlug,
    @Inject(ComparePublishedTools)
    private readonly compareToolsUseCase: ComparePublishedTools,
    @Inject(EstimateToolApiCost)
    private readonly estimateCostUseCase: EstimateToolApiCost,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listPublishedTools',
    summary: 'Lista fichas publicadas do Orbyze Tools com filtros combináveis',
  })
  @ApiQuery({ name: 'task', required: false, type: String })
  @ApiQuery({ name: 'inputLanguage', required: false, type: String })
  @ApiQuery({ name: 'interfaceLanguage', required: false, type: String })
  @ApiQuery({ name: 'free', required: false, type: Boolean })
  @ApiQuery({ name: 'hasApi', required: false, type: Boolean })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiOkResponse({ type: ListPublishedToolsResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  async listTools(
    @Query() rawQuery: Record<string, unknown>,
  ): Promise<ListPublishedToolsResponseDto> {
    const task = typeof rawQuery.task === 'string' ? rawQuery.task : null;
    const inputLanguage =
      typeof rawQuery.inputLanguage === 'string' ? rawQuery.inputLanguage : null;
    const interfaceLanguage =
      typeof rawQuery.interfaceLanguage === 'string' ? rawQuery.interfaceLanguage : null;
    const free = parseBooleanQuery(rawQuery.free, 'free');
    const hasApi = parseBooleanQuery(rawQuery.hasApi, 'hasApi');
    const q = typeof rawQuery.q === 'string' ? rawQuery.q : null;

    const items = await this.listToolsUseCase.execute({
      task,
      inputLanguage,
      interfaceLanguage,
      free,
      hasApi,
      q,
    });

    return {
      items: items.map(toSummaryDto),
    };
  }

  @Get('compare')
  @ApiOperation({
    operationId: 'comparePublishedTools',
    summary: 'Compara de 2 a 4 ferramentas únicas mantendo a ordem definida na URL',
  })
  @ApiQuery({
    name: 'slugs',
    required: true,
    type: String,
    description: 'Lista de 2 a 4 slugs únicos separados por vírgula.',
    example: 'organizador-atas-demo,api-texto-compacta-demo',
  })
  @ApiOkResponse({ type: CompareToolsResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  async compareTools(@Query('slugs') slugs?: string): Promise<CompareToolsResponseDto> {
    const result = await this.compareToolsUseCase.execute(slugs);
    return {
      requestedSlugs: [...result.requestedSlugs],
      items: result.items.map(toDetailDto),
      unavailableSlugs: [...result.unavailableSlugs],
      criteria: result.criteria.map((c) => ({ key: c.key, label: c.label })),
      editorialOriginNote: result.editorialOriginNote,
    };
  }

  @Post('estimate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'estimateToolApiCost',
    summary: 'Simula gasto mensal com API a partir de preços manuais com precisão decimal',
  })
  @ApiBody({ type: EstimateToolCostRequestDto })
  @ApiOkResponse({ type: EstimateToolCostResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  estimateCost(@Body() rawBody: Record<string, unknown> | undefined): EstimateToolCostResponseDto {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return this.estimateCostUseCase.execute({
      calls: body.calls,
      inputTokens: body.inputTokens,
      outputTokens: body.outputTokens,
      currency: body.currency,
      inputPerMillion: body.inputPerMillion,
      outputPerMillion: body.outputPerMillion,
    });
  }

  @Get(':slug')
  @ApiOperation({
    operationId: 'getPublishedToolBySlug',
    summary: 'Obtém a ficha editorial completa de uma ferramenta por slug',
  })
  @ApiOkResponse({ type: ToolDetailDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async getToolBySlug(@Param('slug') slug: string): Promise<ToolDetailDto> {
    const tool = await this.getToolUseCase.execute(slug);
    return toDetailDto(tool);
  }
}
