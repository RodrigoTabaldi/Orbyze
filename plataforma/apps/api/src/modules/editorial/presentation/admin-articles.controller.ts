import { Body, Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { CurrentAccount, RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import { CreateArticleDraft } from '../application/create-article-draft.use-case.js';

export class CreateArticleDraftRequestDto {
  @ApiProperty({
    type: String,
    example: 'Como revisar fontes em resumos de reuniões',
    description: 'Título inicial do rascunho de artigo.',
  })
  title!: string;

  @ApiProperty({
    type: String,
    example: 'revisar-fontes-em-resumos',
    description: 'Slug único do artigo (letras minúsculas, números e hífens).',
  })
  slug!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Roteiro inicial para conferência de atas.',
    description: 'Resumo opcional do artigo.',
  })
  summary?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'trabalho',
    description: 'Slug de tema opcional já cadastrado.',
  })
  topic?: string | null;
}

export class CreatedArticleDraftResponseDto {
  @ApiProperty({ type: String, example: 'art_01J00000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'rev_01J00000000000000001_1' })
  revisionId!: string;

  @ApiProperty({ type: String, example: 'revisar-fontes-em-resumos' })
  slug!: string;

  @ApiProperty({ type: String, example: 'Como revisar fontes em resumos de reuniões' })
  title!: string;

  @ApiProperty({ type: String, nullable: true, example: null })
  summary!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'trabalho' })
  topic!: string | null;

  @ApiProperty({ type: String, enum: ['DRAFT'], example: 'DRAFT' })
  status!: 'DRAFT';

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-27T17:00:00.000Z',
  })
  createdAt!: string;
}

@ApiTags('Admin Editorial')
@Controller('api/v1/admin/articles')
export class AdminArticlesController {
  constructor(
    @Inject(CreateArticleDraft)
    private readonly createArticleDraftUseCase: CreateArticleDraft,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('article:create_draft')
  @ApiOperation({
    operationId: 'createArticleDraft',
    summary:
      'Cria um rascunho de artigo no fluxo editorial (requer papel editor com e-mail confirmado)',
  })
  @ApiBody({ type: CreateArticleDraftRequestDto })
  @ApiCreatedResponse({
    description: 'Rascunho de artigo criado com sucesso.',
    type: CreatedArticleDraftResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Dados de entrada inválidos.',
    type: ApiErrorResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Sessão ausente.',
    type: ApiErrorResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Requer papel editor com e-mail confirmado.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'Slug já existente.',
    type: ApiErrorResponseDto,
  })
  async createDraft(
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<CreatedArticleDraftResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    const draft = await this.createArticleDraftUseCase.execute({
      title: body.title,
      slug: body.slug,
      summary: body.summary,
      topic: body.topic,
      authorId: account.id,
      authorName: account.displayName,
    });

    return {
      id: draft.id,
      revisionId: draft.revisionId,
      slug: draft.slug,
      title: draft.title,
      summary: draft.summary,
      topic: draft.topic,
      status: draft.status,
      createdAt: draft.createdAt,
    };
  }
}
