import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiDomainError } from '../../../common/api-error.js';
import { CurrentAccount, RequireOperation } from '../../../common/auth/auth.decorators.js';
import { AuthorizationGuard } from '../../../common/auth/authorization.guard.js';
import { CsrfOriginGuard } from '../../../common/auth/csrf-origin.guard.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import { NewsSelectionUseCases } from '../application/news-selection.use-cases.js';
import { ClearNewsOverrideRequestDto, SetNewsOverrideRequestDto } from './news-selection.dto.js';

const setOverrideSchema = z.object({
  contentId: z.string().trim().min(1),
  action: z.enum(['PIN_HOME', 'PIN_SELECTION', 'EXCLUDE']),
  position: z.number().int().min(1).max(50).nullable().optional(),
  reason: z.string().trim().min(3).max(500),
  expiresAt: z.string().datetime().nullable().optional(),
});

const clearOverrideSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

@ApiExcludeController()
@Controller('api/v1/admin/news-selection')
@UseGuards(AuthorizationGuard, CsrfOriginGuard)
export class AdminNewsSelectionController {
  constructor(
    @Inject(NewsSelectionUseCases)
    private readonly newsSelectionUseCases: NewsSelectionUseCases,
  ) {}

  @Get('status')
  @RequireOperation('editorial:read')
  async getStatus() {
    return this.newsSelectionUseCases.getSelectionStatus();
  }

  @Post('recompute')
  @HttpCode(HttpStatus.OK)
  @RequireOperation('editorial:publish')
  async recompute(@CurrentAccount() account: AuthenticatedAccount) {
    return this.newsSelectionUseCases.recomputeSelection({
      actorUserId: account.id,
      reason: 'admin_manual_recompute',
    });
  }

  @Post('overrides')
  @HttpCode(HttpStatus.OK)
  @RequireOperation('editorial:publish')
  async setOverride(
    @Body() body: SetNewsOverrideRequestDto,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    const parsed = setOverrideSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'INVALID_OVERRIDE_PAYLOAD',
        message: 'Dados inválidos para intervenção editorial.',
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        })),
      });
    }

    return this.newsSelectionUseCases.setEditorialOverride({
      contentId: parsed.data.contentId,
      action: parsed.data.action,
      position: parsed.data.position ?? null,
      reason: parsed.data.reason,
      actorUserId: account.id,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
    });
  }

  @Delete('overrides/:contentId')
  @HttpCode(HttpStatus.OK)
  @RequireOperation('editorial:publish')
  async clearOverride(
    @Param('contentId') contentId: string,
    @Body() body: ClearNewsOverrideRequestDto,
    @CurrentAccount() account: AuthenticatedAccount,
  ) {
    const parsed = clearOverrideSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new ApiDomainError({
        statusCode: 400,
        code: 'INVALID_OVERRIDE_PAYLOAD',
        message: 'Informe uma justificativa para remover a intervenção editorial.',
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        })),
      });
    }

    return this.newsSelectionUseCases.clearEditorialOverride({
      contentId,
      actorUserId: account.id,
      reason: parsed.data.reason,
    });
  }
}
