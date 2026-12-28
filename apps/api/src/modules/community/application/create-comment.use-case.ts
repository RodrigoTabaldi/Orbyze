import { ApiDomainError } from '../../../common/api-error.js';
import type { AuthenticatedAccount } from '../../identity/domain/account.entity.js';
import {
  computeCommentRequestHash,
  validateCommentBody,
  type PublicCommentRecord,
} from '../domain/discussion.entity.js';
import type { CommunityRepository } from './comment-repository.port.js';
import type { CommentRateLimiter } from './rate-limiter.port.js';

const IDEMPOTENCY_KEY_PATTERN = /^[a-zA-Z0-9._-]{8,128}$/;

export class CreateComment {
  constructor(
    private readonly repository: CommunityRepository,
    private readonly rateLimiter: CommentRateLimiter,
  ) {}

  async execute(input: {
    readonly actor: AuthenticatedAccount;
    readonly articleIdOrSlug: string;
    readonly parentId?: unknown;
    readonly body: unknown;
    readonly idempotencyKey?: unknown;
  }): Promise<{ readonly created: boolean; readonly comment: PublicCommentRecord }> {
    const articleIdOrSlug = input.articleIdOrSlug.trim();
    if (!articleIdOrSlug) {
      throw new ApiDomainError({
        code: 'ARTICLE_NOT_FOUND',
        message: 'Artigo não encontrado ou indisponível.',
        statusCode: 404,
      });
    }

    let idempotencyKey: string | null = null;
    if (input.idempotencyKey !== undefined && input.idempotencyKey !== null) {
      const trimmedKey =
        typeof input.idempotencyKey === 'string' ? input.idempotencyKey.trim() : '';
      if (trimmedKey.length > 0) {
        if (!IDEMPOTENCY_KEY_PATTERN.test(trimmedKey)) {
          throw new ApiDomainError({
            code: 'INVALID_IDEMPOTENCY_KEY',
            message: 'Cabeçalho Idempotency-Key inválido (8 a 128 caracteres seguros).',
            statusCode: 400,
            details: [
              {
                field: 'Idempotency-Key',
                message: 'Use entre 8 e 128 caracteres [a-zA-Z0-9._-].',
              },
            ],
          });
        }
        idempotencyKey = trimmedKey;
      }
    }

    let parentId: string | null = null;
    if (input.parentId !== undefined && input.parentId !== null && input.parentId !== '') {
      if (typeof input.parentId !== 'string' || input.parentId.trim().length === 0) {
        throw new ApiDomainError({
          code: 'INVALID_PARENT_COMMENT',
          message: 'Identificador do comentário pai inválido.',
          statusCode: 400,
          details: [{ field: 'parentId', message: 'Informe um identificador válido.' }],
        });
      }
      parentId = input.parentId.trim();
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

    // Valida destino (artigo publicado + pai raiz do mesmo artigo) antes da idempotência/limite
    const { articleId } = await this.repository.assertCommentTargetValid({
      articleIdOrSlug,
      parentId,
    });

    const requestHash = computeCommentRequestHash({
      articleId,
      parentId,
      body: bodyCheck.value,
    });

    if (idempotencyKey) {
      const existing = await this.repository.findIdempotentComment({
        authorUserId: input.actor.id,
        idempotencyKey,
        requestHash,
      });
      if (existing.kind === 'match') {
        return { created: false, comment: existing.comment };
      }
      if (existing.kind === 'conflict') {
        throw new ApiDomainError({
          code: 'IDEMPOTENCY_CONFLICT',
          message: 'Esta chave de envio já foi utilizada com um conteúdo diferente.',
          statusCode: 409,
        });
      }
    }

    // Aplica limite de 5 publicações por minuto por conta apenas para novas gravações válidas
    const decision = await this.rateLimiter.consumeCommentSlot(input.actor.id);
    if (!decision.allowed) {
      throw new ApiDomainError({
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Limite de 5 publicações por minuto atingido. Aguarde ${decision.retryAfterSeconds}s para tentar novamente.`,
        statusCode: 429,
        retryAfterSeconds: decision.retryAfterSeconds,
      });
    }

    return this.repository.createComment({
      articleIdOrSlug: articleId,
      authorUserId: input.actor.id,
      authorDisplayName: input.actor.displayName,
      parentId,
      body: bodyCheck.value,
      idempotencyKey,
      requestHash,
    });
  }
}
