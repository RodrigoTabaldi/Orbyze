import { Controller, Get, Inject, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import { ApiDomainError } from '../../../common/api-error.js';
import { MAX_NEWS_SELECTION_SIZE } from '../domain/news-selection.js';
import { NewsSelectionUseCases } from '../application/news-selection.use-cases.js';
import { ApiErrorResponseDto } from './articles.dto.js';
import { PublicHomeNewsResponseDto, PublicNewsSelectionResponseDto } from './news-selection.dto.js';

const TOPIC_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const selectionQuerySchema = z.object({
  topic: z
    .string()
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined || raw.trim() === '') return null;
      const normalized = raw.trim().toLowerCase();
      if (normalized.length > 64 || !TOPIC_PATTERN.test(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Use apenas letras minúsculas, números e hífens.',
        });
        return z.NEVER;
      }
      return normalized;
    }),
  limit: z
    .string()
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined || raw === '') return MAX_NEWS_SELECTION_SIZE;
      if (!/^\d+$/.test(raw.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Informe um número inteiro entre 1 e 50.',
        });
        return z.NEVER;
      }
      const parsed = Number.parseInt(raw.trim(), 10);
      if (parsed < 1 || parsed > MAX_NEWS_SELECTION_SIZE) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Use de 1 a 50.',
        });
        return z.NEVER;
      }
      return parsed;
    }),
  cursor: z
    .string()
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined || raw === '') return 0;
      if (!/^\d+$/.test(raw.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Cursor inválido.',
        });
        return z.NEVER;
      }
      return Number.parseInt(raw.trim(), 10);
    }),
});

@ApiTags('Editorial')
@Controller('api/v1/news')
export class NewsSelectionController {
  constructor(
    @Inject(NewsSelectionUseCases)
    private readonly newsSelectionUseCases: NewsSelectionUseCases,
  ) {}

  @Get('selection')
  @ApiOperation({
    operationId: 'getPublicNewsSelection',
    summary: 'Retorna a seleção vigente de até 50 notícias publicadas e os 6 destaques da Home',
    description:
      'Retorna exclusivamente notícias publicadas e elegíveis (excluindo análises e guias) da versão ativa da seleção do Radar.',
  })
  @ApiQuery({ name: 'topic', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'cursor', required: false, type: String })
  @ApiOkResponse({ type: PublicNewsSelectionResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  async getSelection(@Query() rawQuery: Record<string, string | undefined>) {
    const parsed = selectionQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'INVALID_QUERY',
        message: 'Parâmetros de consulta inválidos para seleção de notícias.',
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'query',
          message: issue.message,
        })),
      });
    }

    return this.newsSelectionUseCases.getPublicNewsSelection({
      topic: parsed.data.topic,
      limit: parsed.data.limit,
      offset: parsed.data.cursor,
    });
  }

  @Get('home')
  @ApiOperation({
    operationId: 'getPublicHomeNews',
    summary: 'Retorna até 6 notícias em destaque para a página inicial',
    description:
      'Subconjunto consistente extraído exclusivamente da seleção vigente de 50 notícias do Radar.',
  })
  @ApiOkResponse({ type: PublicHomeNewsResponseDto })
  async getHomeNews() {
    return this.newsSelectionUseCases.getPublicHomeNews();
  }
}
