import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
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
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { CurrentAccount, RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import { EditorialWorkflowUseCases } from '../application/editorial-workflow.use-cases.js';
import { EDITORIAL_TRANSITION_TABLE } from '../domain/editorial-state-machine.js';
import {
  AdminContentDetailDto,
  AdminContentPreviewDto,
  ArchiveContentRequestDto,
  CreateAdminContentRequestDto,
  EditorialPendenciesResponseDto,
  EditorialReferencesResponseDto,
  ListAdminContentsResponseDto,
  PatchAdminContentRequestDto,
  ProcessEditorialEventsResponseDto,
  PublishContentResponseDto,
  PublishRevisionRequestDto,
  SubmitRevisionRequestDto,
} from './admin-contents.dto.js';

@ApiTags('Admin Editorial')
@Controller('api/v1/admin')
export class AdminContentsController {
  constructor(
    @Inject(EditorialWorkflowUseCases)
    private readonly workflow: EditorialWorkflowUseCases,
  ) {}

  @Get('contents')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('editorial:read')
  @ApiOperation({
    operationId: 'listAdminContents',
    summary: 'Lista conteúdos do painel editorial com filtros por tipo, autor, status e data',
  })
  @ApiQuery({ name: 'kind', required: false, type: String })
  @ApiQuery({ name: 'authorId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'workingState', required: false, type: String })
  @ApiQuery({ name: 'topic', required: false, type: String })
  @ApiQuery({ name: 'dateFrom', required: false, type: String })
  @ApiQuery({ name: 'dateTo', required: false, type: String })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiOkResponse({ type: ListAdminContentsResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async listContents(
    @Query() rawQuery: Record<string, unknown>,
  ): Promise<ListAdminContentsResponseDto> {
    const items = await this.workflow.listContents(rawQuery);
    return { items };
  }

  @Post('contents')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:write')
  @ApiOperation({
    operationId: 'createAdminContent',
    summary: 'Cria um novo conteúdo (artigo, conceito, guia, exercício ou ferramenta) em rascunho',
  })
  @ApiBody({ type: CreateAdminContentRequestDto })
  @ApiCreatedResponse({ type: AdminContentDetailDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async createContent(
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<AdminContentDetailDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.workflow.createContent(body, {
      id: account.id,
      displayName: account.displayName,
    })) as unknown as AdminContentDetailDto;
  }

  @Get('contents/:id')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('editorial:read')
  @ApiOperation({
    operationId: 'getAdminContentDetail',
    summary: 'Carrega revisão pública, revisão de trabalho, transições permitidas e histórico',
  })
  @ApiOkResponse({ type: AdminContentDetailDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async getContentDetail(@Param('id') id: string): Promise<AdminContentDetailDto> {
    return (await this.workflow.getContentDetail(id)) as unknown as AdminContentDetailDto;
  }

  @Get('contents/:id/preview')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('editorial:read')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getAdminContentPreview',
    summary: 'Prévia privada da revisão com comparação lado a lado contra a versão pública',
  })
  @ApiQuery({ name: 'revisionId', required: false, type: String })
  @ApiOkResponse({ type: AdminContentPreviewDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async getContentPreview(
    @Param('id') id: string,
    @Query('revisionId') revisionId?: string,
  ): Promise<AdminContentPreviewDto> {
    return (await this.workflow.getContentPreview(
      id,
      revisionId,
    )) as unknown as AdminContentPreviewDto;
  }

  @Patch('contents/:id')
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:write')
  @ApiOperation({
    operationId: 'saveAdminContentRevision',
    summary:
      'Grava uma nova revisão em rascunho validando controle otimista de versão (baseVersion)',
  })
  @ApiBody({ type: PatchAdminContentRequestDto })
  @ApiOkResponse({ type: AdminContentDetailDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async saveRevision(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<AdminContentDetailDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.workflow.saveNewRevision(id, body, {
      id: account.id,
      displayName: account.displayName,
    })) as unknown as AdminContentDetailDto;
  }

  @Post('contents/:id/submit')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:submit')
  @ApiOperation({
    operationId: 'submitAdminContentRevision',
    summary: 'Valida campos obrigatórios por tipo e referências, movendo a revisão para IN_REVIEW',
  })
  @ApiBody({ type: SubmitRevisionRequestDto })
  @ApiOkResponse({ type: AdminContentDetailDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async submitRevision(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<AdminContentDetailDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.workflow.submitRevision(id, body, {
      id: account.id,
      displayName: account.displayName,
    })) as unknown as AdminContentDetailDto;
  }

  @Post('contents/:id/return-draft')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:submit')
  @ApiOperation({
    operationId: 'returnAdminContentToDraft',
    summary: 'Devolve uma revisão em análise (IN_REVIEW) para rascunho (DRAFT)',
  })
  @ApiBody({ type: SubmitRevisionRequestDto })
  @ApiOkResponse({ type: AdminContentDetailDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async returnToDraft(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<AdminContentDetailDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.workflow.returnRevisionToDraft(id, body, {
      id: account.id,
      displayName: account.displayName,
    })) as unknown as AdminContentDetailDto;
  }

  @Post('contents/:id/publish')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:publish')
  @ApiOperation({
    operationId: 'publishAdminContentRevision',
    summary:
      'Promove transacionalmente a revisão para publicação vigente e registra evento durável ContentPublished',
  })
  @ApiBody({ type: PublishRevisionRequestDto })
  @ApiOkResponse({ type: PublishContentResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async publishRevision(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<PublishContentResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    const result = await this.workflow.publishRevision(id, body, {
      id: account.id,
      displayName: account.displayName,
    });
    return {
      content: result.detail as unknown as AdminContentDetailDto,
      eventId: result.eventId,
    };
  }

  @Post('contents/:id/archive')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:archive')
  @ApiOperation({
    operationId: 'archiveAdminContent',
    summary: 'Arquiva o conteúdo com motivo obrigatório e registra evento ContentArchived',
  })
  @ApiBody({ type: ArchiveContentRequestDto })
  @ApiOkResponse({ type: PublishContentResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async archiveContent(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<PublishContentResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    const result = await this.workflow.archiveContent(id, body, {
      id: account.id,
      displayName: account.displayName,
    });
    return {
      content: result.detail as unknown as AdminContentDetailDto,
      eventId: result.eventId,
    };
  }

  @Post('contents/:id/restore-draft')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:archive')
  @ApiOperation({
    operationId: 'restoreAdminContentToDraft',
    summary: 'Reabre um conteúdo arquivado criando uma nova revisão em rascunho',
  })
  @ApiOkResponse({ type: AdminContentDetailDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async restoreToDraft(
    @Param('id') id: string,
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<AdminContentDetailDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.workflow.restoreArchivedToDraft(id, body, {
      id: account.id,
      displayName: account.displayName,
    })) as unknown as AdminContentDetailDto;
  }

  @Get('editorial/pendencies')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('editorial:read')
  @ApiOperation({
    operationId: 'getEditorialPendencies',
    summary: 'Lista pendências editoriais (revisões aguardando análise e eventos pendentes/falhos)',
  })
  @ApiOkResponse({ type: EditorialPendenciesResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async getPendencies(): Promise<EditorialPendenciesResponseDto> {
    return (await this.workflow.listPendencies()) as unknown as EditorialPendenciesResponseDto;
  }

  @Get('editorial/references')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('editorial:read')
  @ApiOperation({
    operationId: 'getEditorialReferences',
    summary: 'Lista temas, autores, conceitos, guias e exercícios disponíveis para vínculo',
  })
  @ApiOkResponse({ type: EditorialReferencesResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async getReferences(): Promise<EditorialReferencesResponseDto> {
    return (await this.workflow.listReferences()) as unknown as EditorialReferencesResponseDto;
  }

  @Post('editorial/events/process')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfOriginGuard, AuthorizationGuard)
  @RequireOperation('editorial:process_events')
  @ApiOperation({
    operationId: 'processEditorialEvents',
    summary:
      'Executa o consumidor idempotente de eventos editoriais pendentes (ou reprocessa um eventId específico)',
  })
  @ApiOkResponse({ type: ProcessEditorialEventsResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async processEvents(
    @Body() rawBody: Record<string, unknown> | undefined,
  ): Promise<ProcessEditorialEventsResponseDto> {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    return (await this.workflow.processPendingEvents({
      eventId: typeof body.eventId === 'string' ? body.eventId.trim() || undefined : undefined,
      includeFailed: body.includeFailed === true,
      limit: typeof body.limit === 'number' ? body.limit : undefined,
    })) as unknown as ProcessEditorialEventsResponseDto;
  }

  @Get('editorial/transitions-table')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('editorial:read')
  @ApiOperation({
    operationId: 'getEditorialTransitionsTable',
    summary: 'Retorna a tabela oficial de transições permitidas da máquina de estados editorial',
  })
  async getTransitionsTable() {
    return {
      transitions: EDITORIAL_TRANSITION_TABLE,
    };
  }
}
