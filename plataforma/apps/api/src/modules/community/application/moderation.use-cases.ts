import { ApiDomainError } from '../../../common/api-error.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import {
  MODERATION_ACTION_VALUES,
  parseModerationAction,
  validateModerationReason,
  type ModerationActionAuditRecord,
  type ModerationQueueItem,
} from '../domain/discussion.entity.js';
import type {
  CommunityRepository,
  ModerateCommentOutcome,
  ResolveReportOutcome,
} from './comment-repository.port.js';

export const DEFAULT_MODERATION_QUEUE_LIMIT = 20;
export const MAX_MODERATION_QUEUE_LIMIT = 50;

export class ListModerationQueue {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(input?: {
    readonly status?: 'OPEN' | 'ALL';
    readonly limit?: number;
  }): Promise<{ readonly items: readonly ModerationQueueItem[] }> {
    const status = input?.status === 'ALL' ? 'ALL' : 'OPEN';
    const rawLimit = input?.limit ?? DEFAULT_MODERATION_QUEUE_LIMIT;
    const safeLimit = Math.min(Math.max(1, Math.trunc(rawLimit)), MAX_MODERATION_QUEUE_LIMIT);
    const items = await this.repository.listModerationQueue({
      status,
      limit: safeLimit,
    });
    return { items };
  }
}

function validateModerationInput(input: {
  readonly action: unknown;
  readonly reason: unknown;
  readonly version: unknown;
}): {
  readonly action: 'keep' | 'hide' | 'restore';
  readonly reason: string;
  readonly version: number;
} {
  const action = parseModerationAction(input.action);
  if (!action) {
    throw new ApiDomainError({
      code: 'INVALID_MODERATION_ACTION',
      message: `Ação inválida. Use uma das opções: ${MODERATION_ACTION_VALUES.join(', ')}.`,
      statusCode: 400,
      details: [{ field: 'action', message: 'Use keep, hide ou restore.' }],
    });
  }

  const reasonCheck = validateModerationReason(input.reason);
  if (!reasonCheck.ok) {
    throw new ApiDomainError({
      code: 'INVALID_MODERATION_REASON',
      message: reasonCheck.message,
      statusCode: 400,
      details: [{ field: 'reason', message: reasonCheck.message }],
    });
  }

  const version =
    typeof input.version === 'number' && Number.isInteger(input.version) && input.version >= 1
      ? input.version
      : null;
  if (version === null) {
    throw new ApiDomainError({
      code: 'INVALID_VERSION',
      message: 'Informe a versão inteira positiva do comentário para confirmar a decisão.',
      statusCode: 400,
      details: [{ field: 'version', message: 'Use um número inteiro >= 1.' }],
    });
  }

  return { action, reason: reasonCheck.value, version };
}

export class ResolveModerationReport {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(input: {
    readonly moderator: AuthenticatedAccount;
    readonly reportId: string;
    readonly action: unknown;
    readonly reason: unknown;
    readonly version: unknown;
    readonly requestId: string | null;
  }): Promise<ResolveReportOutcome> {
    const reportId = input.reportId.trim();
    if (!reportId) {
      throw new ApiDomainError({
        code: 'REPORT_NOT_FOUND',
        message: 'Denúncia não encontrada.',
        statusCode: 404,
      });
    }

    const validated = validateModerationInput(input);
    return this.repository.resolveReport({
      reportId,
      moderatorUserId: input.moderator.id,
      action: validated.action,
      reason: validated.reason,
      version: validated.version,
      requestId: input.requestId,
    });
  }
}

export class ModerateComment {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(input: {
    readonly moderator: AuthenticatedAccount;
    readonly commentId: string;
    readonly action: unknown;
    readonly reason: unknown;
    readonly version: unknown;
    readonly requestId: string | null;
  }): Promise<ModerateCommentOutcome> {
    const commentId = input.commentId.trim();
    if (!commentId) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }

    const validated = validateModerationInput(input);
    return this.repository.moderateComment({
      commentId,
      moderatorUserId: input.moderator.id,
      action: validated.action,
      reason: validated.reason,
      version: validated.version,
      requestId: input.requestId,
    });
  }
}

export class ListModerationActions {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(input?: {
    readonly commentId?: string;
    readonly limit?: number;
  }): Promise<{ readonly items: readonly ModerationActionAuditRecord[] }> {
    const rawLimit = input?.limit ?? DEFAULT_MODERATION_QUEUE_LIMIT;
    const safeLimit = Math.min(Math.max(1, Math.trunc(rawLimit)), MAX_MODERATION_QUEUE_LIMIT);
    const items = await this.repository.listModerationActions({
      commentId: input?.commentId?.trim() || undefined,
      limit: safeLimit,
    });
    return { items };
  }
}
