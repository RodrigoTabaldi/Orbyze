import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';
import { CurrentAccount, RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import {
  AUTH_SESSION_RESOLVER_TOKEN,
  type AuthSessionResolver,
} from '../../identity/application/identity-repository.port.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import {
  ExecuteVisitorImport,
  GetImportPreview,
  GetMeuEspacoDashboard,
  SetGuideFavorite,
} from '../application/meu-espaco.use-cases.js';
import { LearningActorService } from '../infrastructure/visitor-cookie.service.js';
import {
  ExecuteImportRequestDto,
  ExecuteImportResponseDto,
  ImportPreviewResponseDto,
  MeuEspacoDashboardResponseDto,
} from './meu-espaco.dto.js';

@ApiTags('Meu Espaço')
@Controller('api/v1/me')
export class MeuEspacoController {
  constructor(
    @Inject(GetImportPreview)
    private readonly getImportPreviewUseCase: GetImportPreview,
    @Inject(ExecuteVisitorImport)
    private readonly executeVisitorImportUseCase: ExecuteVisitorImport,
    @Inject(SetGuideFavorite)
    private readonly setGuideFavoriteUseCase: SetGuideFavorite,
    @Inject(GetMeuEspacoDashboard)
    private readonly getMeuEspacoDashboardUseCase: GetMeuEspacoDashboard,
    @Inject(LearningActorService)
    private readonly actorService: LearningActorService,
    @Inject(AUTH_SESSION_RESOLVER_TOKEN)
    private readonly sessionResolver: AuthSessionResolver,
  ) {}

  @Get('space')
  @ApiOperation({
    operationId: 'getMeuEspacoDashboard',
    summary:
      'Retorna o painel de retomada (Continuar, Favoritos, Concluídos, totais e prévia de importação)',
  })
  @ApiOkResponse({
    description: 'Painel Meu Espaço retornado com sucesso.',
    type: MeuEspacoDashboardResponseDto,
  })
  async getSpace(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeuEspacoDashboardResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    const [account, resolvedActor, visitorFromCookie] = await Promise.all([
      this.sessionResolver.resolveFromHeaders(req.headers),
      this.actorService.resolveActor({
        headers: req.headers,
        response: res,
        createIfMissing: false,
      }),
      this.actorService.resolveVisitorActorFromCookieOnly(req.headers),
    ]);

    const dashboard = await this.getMeuEspacoDashboardUseCase.execute({
      userId: account?.id ?? null,
      userEmail: account?.email ?? null,
      actorId: resolvedActor?.actorId ?? null,
      actorKind: resolvedActor
        ? resolvedActor.kind === 'ACCOUNT'
          ? 'account'
          : 'visitor'
        : account
          ? 'account'
          : 'anonymous',
      sourceVisitorActorId: account ? (visitorFromCookie?.actorId ?? null) : null,
    });

    return {
      ...dashboard,
      importPreview: dashboard.importPreview
        ? {
            ...dashboard.importPreview,
            guides: [...dashboard.importPreview.guides],
          }
        : null,
      continueGuides: [...dashboard.continueGuides],
      favoriteGuides: [...dashboard.favoriteGuides],
      completedGuides: [...dashboard.completedGuides],
      allGuides: [...dashboard.allGuides],
    };
  }

  @Get('import-preview')
  @UseGuards(AuthorizationGuard)
  @RequireOperation('profile:read')
  @ApiOperation({
    operationId: 'getVisitorImportPreview',
    summary:
      'Verifica atividades de visitante no cookie e gera prévia assinada para importação na conta',
  })
  @ApiOkResponse({
    description: 'Prévia de importação retornada com sucesso.',
    type: ImportPreviewResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Sessão autenticada obrigatória.',
    type: ApiErrorResponseDto,
  })
  async getImportPreview(
    @CurrentAccount() account: AuthenticatedAccount,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ImportPreviewResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    const visitor = await this.actorService.resolveVisitorActorFromCookieOnly(req.headers);
    const preview = await this.getImportPreviewUseCase.execute({
      userId: account.id,
      userEmail: account.email,
      sourceVisitorActorId: visitor?.actorId ?? null,
    });

    return {
      ...preview,
      guides: [...preview.guides],
    };
  }

  @Post('imports')
  @HttpCode(200)
  @UseGuards(AuthorizationGuard, CsrfOriginGuard)
  @RequireOperation('profile:update_display_name')
  @ApiOperation({
    operationId: 'executeVisitorImport',
    summary:
      'Confirma (confirm=true) ou adia ("Agora não", confirm=false) a importação do progresso de visitante',
  })
  @ApiBody({ type: ExecuteImportRequestDto })
  @ApiOkResponse({
    description: 'Resultado da decisão de importação.',
    type: ExecuteImportResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Payload ou previewToken inválido.',
    type: ApiErrorResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Sessão autenticada obrigatória.',
    type: ApiErrorResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Origem inválida ou token pertence a outra conta.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'Visitante já importado em outra conta ou prévia expirada/desatualizada.',
    type: ApiErrorResponseDto,
  })
  async executeImport(
    @CurrentAccount() account: AuthenticatedAccount,
    @Body() body: ExecuteImportRequestDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ExecuteImportResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    const visitor = await this.actorService.resolveVisitorActorFromCookieOnly(req.headers);
    const result = await this.executeVisitorImportUseCase.execute({
      userId: account.id,
      sourceVisitorActorId: visitor?.actorId ?? null,
      confirm: body?.confirm,
      previewToken: body?.previewToken,
    });

    if (result.imported && !result.idempotentReplay) {
      this.actorService.rotateVisitorCookie(res);
    }

    return result;
  }

  @Put('favorites/guides/:slug')
  @HttpCode(204)
  @UseGuards(AuthorizationGuard, CsrfOriginGuard)
  @RequireOperation('profile:update_display_name')
  @ApiOperation({
    operationId: 'favoriteGuide',
    summary: 'Salva um guia nos favoritos da conta autenticada (idempotente)',
  })
  @ApiParam({ name: 'slug', type: String })
  @ApiNoContentResponse({ description: 'Guia favoritado com sucesso.' })
  @ApiUnauthorizedResponse({
    description: 'Sessão autenticada obrigatória.',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Guia não encontrado.',
    type: ApiErrorResponseDto,
  })
  async favoriteGuide(
    @CurrentAccount() account: AuthenticatedAccount,
    @Param('slug') slug: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    await this.setGuideFavoriteUseCase.execute(account.id, slug, true);
  }

  @Delete('favorites/guides/:slug')
  @HttpCode(204)
  @UseGuards(AuthorizationGuard, CsrfOriginGuard)
  @RequireOperation('profile:update_display_name')
  @ApiOperation({
    operationId: 'unfavoriteGuide',
    summary: 'Remove um guia dos favoritos da conta autenticada (idempotente)',
  })
  @ApiParam({ name: 'slug', type: String })
  @ApiNoContentResponse({ description: 'Guia removido dos favoritos com sucesso.' })
  @ApiUnauthorizedResponse({
    description: 'Sessão autenticada obrigatória.',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Guia não encontrado.',
    type: ApiErrorResponseDto,
  })
  async unfavoriteGuide(
    @CurrentAccount() account: AuthenticatedAccount,
    @Param('slug') slug: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    await this.setGuideFavoriteUseCase.execute(account.id, slug, false);
  }
}
