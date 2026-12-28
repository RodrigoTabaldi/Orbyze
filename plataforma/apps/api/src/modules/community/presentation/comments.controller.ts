import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiDomainError } from '../../../common/api-error.js';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { CurrentAccount, RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import { CreateComment } from '../application/create-comment.use-case.js';
import { EditComment } from '../application/edit-comment.use-case.js';
import {
  DEFAULT_ARTICLE_COMMENTS_LIMIT,
  ListArticleComments,
  MAX_ARTICLE_COMMENTS_LIMIT,
} from '../application/list-article-comments.use-case.js';
import {
  DEFAULT_REPLIES_LIMIT,
  GetCommentThread,
  ListCommentReplies,
  MAX_REPLIES_LIMIT,
} from '../application/list-comment-replies.use-case.js';
import { ReportComment } from '../application/report-comment.use-case.js';
import {
  ArticleCommentsResponseDto,
  CommentRepliesResponseDto,
  CommentThreadResponseDto,
  CreateCommentBodyDto,
  EditCommentBodyDto,
  PublicCommentDto,
  ReportCommentBodyDto,
  ReportCreatedResponseDto,
} from './community.dto.js';

function parseBoundedIntQuery(
  raw: string | undefined,
  defaultVal: number,
  maxVal: number,
  field: string,
): number {
  if (raw === undefined || raw === '') {
    return defaultVal;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new ApiDomainError({
      code: 'INVALID_QUERY',
      message: `Use um número inteiro de 1 a ${maxVal} em ${field}.`,
      statusCode: 400,
      details: [{ field, message: `Use de 1 a ${maxVal}.` }],
    });
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (parsed < 1 || parsed > maxVal) {
    throw new ApiDomainError({
      code: 'INVALID_QUERY',
      message: `Use um número inteiro de 1 a ${maxVal} em ${field}.`,
      statusCode: 400,
      details: [{ field, message: `Use de 1 a ${maxVal}.` }],
    });
  }
  return parsed;
}

@ApiTags('Hub')
@Controller('api/v1')
export class CommentsController {
  constructor(
    @Inject(ListArticleComments)
    private readonly listArticleCommentsUseCase: ListArticleComments,
    @Inject(ListCommentReplies)
    private readonly listCommentRepliesUseCase: ListCommentReplies,
    @Inject(GetCommentThread)
    private readonly getCommentThreadUseCase: GetCommentThread,
    @Inject(CreateComment)
    private readonly createCommentUseCase: CreateComment,
    @Inject(EditComment)
    private readonly editCommentUseCase: EditComment,
    @Inject(ReportComment)
    private readonly reportCommentUseCase: ReportComment,
  ) {}

  @Get('articles/:id/comments')
  @ApiOperation({
    operationId: 'listArticleComments',
    summary: 'Lista comentários raiz paginados de um artigo do Radar com prévia de até 3 respostas',
  })
  @ApiParam({ name: 'id', description: 'Identificador ou slug do artigo publicado.' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiQuery({ name: 'cursor', required: false, type: String })
  @ApiOkResponse({ type: ArticleCommentsResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async listArticleComments(
    @Param('id') idOrSlug: string,
    @Query('limit') rawLimit?: string,
    @Query('cursor') cursor?: string,
  ): Promise<ArticleCommentsResponseDto> {
    const limit = parseBoundedIntQuery(
      rawLimit,
      DEFAULT_ARTICLE_COMMENTS_LIMIT,
      MAX_ARTICLE_COMMENTS_LIMIT,
      'limit',
    );
    const result = await this.listArticleCommentsUseCase.execute({
      articleIdOrSlug: idOrSlug,
      limit,
      cursor: cursor?.trim() || null,
    });
    return {
      articleId: result.articleId,
      articleSlug: result.articleSlug,
      visibleCount: result.visibleCount,
      threads: result.threads.map((t) => ({
        ...t,
        repliesPreview: [...t.repliesPreview],
      })),
      nextCursor: result.nextCursor,
    };
  }

  @Post('articles/:id/comments')
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('comment:create')
  @ApiOperation({
    operationId: 'createArticleComment',
    summary: 'Publica comentário raiz ou resposta de 1 nível em artigo publicado do Radar',
  })
  @ApiParam({ name: 'id', description: 'Identificador ou slug do artigo publicado.' })
  @ApiBody({ type: CreateCommentBodyDto })
  @ApiCreatedResponse({ type: PublicCommentDto })
  @ApiOkResponse({
    description:
      'Retentativa idempotente com a mesma Idempotency-Key retornou o comentário já criado.',
    type: PublicCommentDto,
  })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiUnprocessableEntityResponse({ type: ApiErrorResponseDto })
  @ApiTooManyRequestsResponse({ type: ApiErrorResponseDto })
  async createComment(
    @Param('id') articleIdOrSlug: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() body: { body?: unknown; parentId?: unknown },
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PublicCommentDto> {
    const result = await this.createCommentUseCase.execute({
      actor: account,
      articleIdOrSlug,
      parentId: body?.parentId,
      body: body?.body,
      idempotencyKey,
    });
    res.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
    return result.comment;
  }

  @Get('comments/:id')
  @ApiOperation({
    operationId: 'getCommentById',
    summary: 'Consulta um comentário por ID e sua conversa raiz preservada',
  })
  @ApiParam({ name: 'id', description: 'ID do comentário.' })
  @ApiOkResponse({ type: CommentThreadResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async getComment(@Param('id') commentId: string): Promise<CommentThreadResponseDto> {
    const found = await this.getCommentThreadUseCase.execute(commentId);
    return {
      comment: found.comment,
      thread: {
        ...found.thread,
        repliesPreview: [...found.thread.repliesPreview],
      },
    };
  }

  @Get('comments/:id/replies')
  @ApiOperation({
    operationId: 'listCommentReplies',
    summary: 'Lista paginada em ordem crescente de respostas visíveis de um comentário raiz',
  })
  @ApiParam({ name: 'id', description: 'ID do comentário raiz.' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiQuery({ name: 'cursor', required: false, type: String })
  @ApiOkResponse({ type: CommentRepliesResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async listReplies(
    @Param('id') commentId: string,
    @Query('limit') rawLimit?: string,
    @Query('cursor') cursor?: string,
  ): Promise<CommentRepliesResponseDto> {
    const limit = parseBoundedIntQuery(rawLimit, DEFAULT_REPLIES_LIMIT, MAX_REPLIES_LIMIT, 'limit');
    const result = await this.listCommentRepliesUseCase.execute({
      commentId,
      limit,
      cursor: cursor?.trim() || null,
    });
    return {
      parentCommentId: result.parentCommentId,
      articleId: result.articleId,
      items: [...result.items],
      nextCursor: result.nextCursor,
    };
  }

  @Patch('comments/:id')
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('comment:edit_own')
  @ApiOperation({
    operationId: 'editOwnComment',
    summary: 'Edita o texto simples do próprio comentário visível e incrementa sua versão',
  })
  @ApiParam({ name: 'id', description: 'ID do comentário.' })
  @ApiBody({ type: EditCommentBodyDto })
  @ApiOkResponse({ type: PublicCommentDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async editComment(
    @Param('id') commentId: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() body: { body?: unknown },
  ): Promise<PublicCommentDto> {
    return this.editCommentUseCase.execute({
      actor: account,
      commentId,
      body: body?.body,
    });
  }

  @Post('comments/:id/reports')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('report:create')
  @ApiOperation({
    operationId: 'reportComment',
    summary:
      'Registra denúncia com motivo enumerado e bloqueia denúncia aberta duplicada do mesmo autor',
  })
  @ApiParam({ name: 'id', description: 'ID do comentário denunciado.' })
  @ApiBody({ type: ReportCommentBodyDto })
  @ApiCreatedResponse({ type: ReportCreatedResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async reportComment(
    @Param('id') commentId: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() body: { reason?: unknown; details?: unknown },
  ): Promise<ReportCreatedResponseDto> {
    return this.reportCommentUseCase.execute({
      actor: account,
      commentId,
      reason: body?.reason,
      details: body?.details,
    });
  }
}
