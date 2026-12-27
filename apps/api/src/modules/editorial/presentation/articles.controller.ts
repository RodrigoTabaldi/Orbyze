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
import { z } from 'zod';
import { ApiDomainError } from '../../../common/api-error.js';
import { GetPublishedArticleBySlug } from '../application/get-published-article-by-slug.use-case.js';
import {
  DEFAULT_ARTICLES_LIMIT,
  ListPublishedArticles,
  MAX_ARTICLES_LIMIT,
} from '../application/list-published-articles.use-case.js';
import { ARTICLE_TYPES, type ArticleType } from '../domain/article.entity.js';
import {
  ApiErrorResponseDto,
  ListPublishedArticlesResponseDto,
  PublishedArticleDetailDto,
  PublishedArticleItemDto,
} from './articles.dto.js';

const TOPIC_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const listArticlesQuerySchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined || raw === '') {
        return DEFAULT_ARTICLES_LIMIT;
      }
      if (!/^-?\d+$/.test(raw.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Informe um número inteiro entre 1 e 50.',
        });
        return z.NEVER;
      }
      const parsed = Number.parseInt(raw.trim(), 10);
      if (parsed < 1 || parsed > MAX_ARTICLES_LIMIT) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Use de 1 a 50.',
        });
        return z.NEVER;
      }
      return parsed;
    }),
  topic: z
    .string()
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined || raw.trim() === '') {
        return null;
      }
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
  type: z
    .string()
    .optional()
    .transform((raw, ctx): ArticleType | null => {
      if (raw === undefined || raw.trim() === '') {
        return null;
      }
      const normalized = raw.trim().toLowerCase();
      if (!(ARTICLE_TYPES as readonly string[]).includes(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Use news, analysis ou editorial_guide.',
        });
        return z.NEVER;
      }
      return normalized as ArticleType;
    }),
  cursor: z
    .string()
    .optional()
    .transform((raw) => {
      if (raw === undefined || raw === '') {
        return null;
      }
      return raw;
    }),
});

@ApiTags('Editorial')
@Controller('api/v1/articles')
export class ArticlesController {
  constructor(
    @Inject(ListPublishedArticles)
    private readonly listPublishedArticlesUseCase: ListPublishedArticles,
    @Inject(GetPublishedArticleBySlug)
    private readonly getPublishedArticleBySlugUseCase: GetPublishedArticleBySlug,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listPublishedArticles',
    summary: 'Lista artigos publicados do Orbyze Radar com paginação por cursor estável',
    description:
      'Retorna exclusivamente revisões publicadas ordenadas de forma decrescente por (publishedAt, id). Filtros de tema (topic) e tipo (type) são aplicados antes da paginação. Todas as datas são expressas em UTC (ISO-8601).',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Quantidade de artigos por página (padrão 12, mínimo 1, máximo 50).',
    example: 12,
  })
  @ApiQuery({
    name: 'topic',
    required: false,
    type: String,
    description: 'Filtro opcional por slug de tema (ex.: estudos, trabalho, desenvolvimento).',
    example: 'trabalho',
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: [...ARTICLE_TYPES],
    description: 'Filtro opcional por tipo editorial (news, analysis ou editorial_guide).',
    example: 'analysis',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    type: String,
    description: 'Cursor opaco retornado em nextCursor na página anterior.',
  })
  @ApiOkResponse({
    description: 'Página de artigos publicados retornada com sucesso.',
    type: ListPublishedArticlesResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Parâmetros de consulta inválidos (INVALID_QUERY) ou cursor inválido (INVALID_CURSOR).',
    type: ApiErrorResponseDto,
  })
  async listArticles(
    @Query() rawQuery: Record<string, unknown>,
  ): Promise<ListPublishedArticlesResponseDto> {
    const normalizedRaw = {
      limit: typeof rawQuery.limit === 'string' ? rawQuery.limit : undefined,
      topic: typeof rawQuery.topic === 'string' ? rawQuery.topic : undefined,
      type: typeof rawQuery.type === 'string' ? rawQuery.type : undefined,
      cursor: typeof rawQuery.cursor === 'string' ? rawQuery.cursor : undefined,
    };

    if (
      (rawQuery.limit !== undefined && typeof rawQuery.limit !== 'string') ||
      (rawQuery.topic !== undefined && typeof rawQuery.topic !== 'string') ||
      (rawQuery.type !== undefined && typeof rawQuery.type !== 'string') ||
      (rawQuery.cursor !== undefined && typeof rawQuery.cursor !== 'string')
    ) {
      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: 'Parâmetros de consulta repetidos ou inválidos.',
        statusCode: 400,
      });
    }

    const parsed = listArticlesQuerySchema.safeParse(normalizedRaw);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: String(issue.path[0] ?? 'query'),
        message: issue.message,
      }));
      const primaryMessage =
        details.find((d) => d.field === 'limit')?.message ?? 'Parâmetros de consulta inválidos.';

      throw new ApiDomainError({
        code: 'INVALID_QUERY',
        message: primaryMessage,
        statusCode: 400,
        details,
      });
    }

    const result = await this.listPublishedArticlesUseCase.execute({
      limit: parsed.data.limit,
      topic: parsed.data.topic,
      type: parsed.data.type,
      cursor: parsed.data.cursor,
    });

    const items: PublishedArticleItemDto[] = result.items.map((item) => ({
      id: item.id,
      slug: item.slug,
      type: item.type,
      featured: item.featured,
      title: item.title,
      summary: item.summary,
      topic: item.topic,
      readingMinutes: item.readingMinutes,
      eventDate: item.eventDate,
      publishedAt: item.publishedAt,
      reviewedAt: item.reviewedAt,
    }));

    return {
      items,
      nextCursor: result.nextCursor,
    };
  }

  @Get(':slug')
  @ApiOperation({
    operationId: 'getPublishedArticleBySlug',
    summary: 'Obtém o detalhe de um artigo publicado do Orbyze Radar pelo slug',
    description:
      'Retorna exclusivamente artigos com status PUBLISHED, incluindo fontes verificáveis, seções estruturadas e vínculos ativos para Atlas e Academy. Retorna 404 ARTICLE_NOT_FOUND para rascunhos, arquivados ou slugs inexistentes.',
  })
  @ApiParam({
    name: 'slug',
    type: String,
    example: 'como-conferir-uma-ata',
    description: 'Slug único do artigo publicado.',
  })
  @ApiOkResponse({
    description: 'Detalhe do artigo publicado.',
    type: PublishedArticleDetailDto,
  })
  @ApiNotFoundResponse({
    description: 'Artigo não encontrado, em rascunho ou arquivado (ARTICLE_NOT_FOUND).',
    type: ApiErrorResponseDto,
  })
  async getArticleBySlug(@Param('slug') slug: string): Promise<PublishedArticleDetailDto> {
    const detail = await this.getPublishedArticleBySlugUseCase.execute(slug);
    return {
      id: detail.id,
      slug: detail.slug,
      type: detail.type,
      featured: detail.featured,
      title: detail.title,
      summary: detail.summary,
      topic: detail.topic,
      readingMinutes: detail.readingMinutes,
      eventDate: detail.eventDate,
      publishedAt: detail.publishedAt,
      reviewedAt: detail.reviewedAt,
      authorName: detail.authorName,
      twoSentenceSynthesis: detail.twoSentenceSynthesis,
      bodyMarkdown: detail.bodyMarkdown,
      sections: detail.sections,
      sources: detail.sources,
      discussionPrompt: detail.discussionPrompt,
      primaryAction: detail.primaryAction,
      concept: detail.concept,
      guide: detail.guide,
      isFictional: detail.isFictional,
    };
  }
}
