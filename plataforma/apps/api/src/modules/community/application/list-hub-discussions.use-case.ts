import { ApiDomainError } from '../../../common/api-error.js';
import type { HubDiscussionSummary } from '../domain/discussion.entity.js';
import type { CommunityRepository } from './comment-repository.port.js';
import {
  decodeCommunityCursor,
  InvalidCommunityCursorError,
  type DecodedTimeIdCursor,
} from './community-cursor.js';

export const DEFAULT_HUB_DISCUSSIONS_LIMIT = 12;
export const MAX_HUB_DISCUSSIONS_LIMIT = 50;

export class ListHubDiscussions {
  constructor(private readonly repository: CommunityRepository) {}

  async execute(input: { readonly limit?: number; readonly cursor?: string | null }): Promise<{
    readonly items: readonly HubDiscussionSummary[];
    readonly nextCursor: string | null;
  }> {
    const rawLimit = input.limit ?? DEFAULT_HUB_DISCUSSIONS_LIMIT;
    const safeLimit = Math.min(Math.max(1, Math.trunc(rawLimit)), MAX_HUB_DISCUSSIONS_LIMIT);

    let after: DecodedTimeIdCursor | undefined;
    if (input.cursor && input.cursor.trim().length > 0) {
      try {
        after = decodeCommunityCursor(input.cursor.trim(), 'hub');
      } catch (error) {
        if (error instanceof InvalidCommunityCursorError) {
          throw new ApiDomainError({
            code: 'INVALID_CURSOR',
            message: 'Cursor de paginação inválido para discussões do Hub.',
            statusCode: 400,
          });
        }
        throw error;
      }
    }

    return this.repository.listHubDiscussions({
      limit: safeLimit,
      after,
    });
  }
}
