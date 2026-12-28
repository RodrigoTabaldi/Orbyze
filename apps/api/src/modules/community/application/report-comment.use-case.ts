import { ApiDomainError } from '../../../common/api-error.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import {
  parseReportReason,
  REPORT_REASON_VALUES,
  validateOptionalReportDetails,
  type ModerationReportStatus,
  type ReportReasonValue,
} from '../domain/discussion.entity.js';
import type { CommunityRepository } from './comment-repository.port.js';

export class ReportComment {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(input: {
    readonly actor: AuthenticatedAccount;
    readonly commentId: string;
    readonly reason: unknown;
    readonly details?: unknown;
  }): Promise<{
    readonly id: string;
    readonly commentId: string;
    readonly reason: ReportReasonValue;
    readonly status: ModerationReportStatus;
    readonly commentVersion: number;
    readonly createdAt: string;
  }> {
    const commentId = input.commentId.trim();
    if (!commentId) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }

    const reason = parseReportReason(input.reason);
    if (!reason) {
      throw new ApiDomainError({
        code: 'INVALID_REPORT_REASON',
        message: `Selecione um motivo válido para denúncia (${REPORT_REASON_VALUES.join(', ')}).`,
        statusCode: 400,
        details: [{ field: 'reason', message: 'Motivo de denúncia obrigatório.' }],
      });
    }

    const detailsCheck = validateOptionalReportDetails(input.details);
    if (!detailsCheck.ok) {
      throw new ApiDomainError({
        code: 'INVALID_REPORT_DETAILS',
        message: detailsCheck.message,
        statusCode: 400,
        details: [{ field: 'details', message: detailsCheck.message }],
      });
    }

    return this.repository.reportComment({
      commentId,
      reporterUserId: input.actor.id,
      reason,
      details: detailsCheck.value,
    });
  }
}
