import { ApiDomainError } from '../../../common/api-error.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import { validateCommentBody, type PublicCommentRecord } from '../domain/discussion.entity.js';
import type { CommunityRepository } from './comment-repository.port.js';

export class EditComment {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(input: {
    readonly actor: AuthenticatedAccount;
    readonly commentId: string;
    readonly body: unknown;
  }): Promise<PublicCommentRecord> {
    const commentId = input.commentId.trim();
    if (!commentId) {
      throw new ApiDomainError({
        code: 'COMMENT_NOT_FOUND',
        message: 'Comentário não encontrado.',
        statusCode: 404,
      });
    }

    const bodyCheck = validateCommentBody(input.body);
    if (!bodyCheck.ok) {
      throw new ApiDomainError({
        code: 'INVALID_COMMENT_BODY',
        message: bodyCheck.message,
        statusCode: 400,
        details: [{ field: 'body', message: bodyCheck.message }],
      });
    }

    return this.repository.editComment({
      commentId,
      actorUserId: input.actor.id,
      body: bodyCheck.value,
    });
  }
}
