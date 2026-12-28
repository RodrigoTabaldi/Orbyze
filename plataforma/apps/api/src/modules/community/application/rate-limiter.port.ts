export const COMMENT_RATE_LIMITER_TOKEN = Symbol('COMMENT_RATE_LIMITER_TOKEN');

export interface CommentRateLimitDecision {
  readonly allowed: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

export interface CommentRateLimiter {
  consumeCommentSlot(userId: string): Promise<CommentRateLimitDecision>;
}
