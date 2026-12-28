import crypto from 'node:crypto';

export const COMMENT_MIN_LENGTH = 2;
export const COMMENT_MAX_LENGTH = 1500;
export const MAX_COMMENTS_PER_MINUTE = 5;
export const COMMENT_RATE_WINDOW_SECONDS = 60;
export const REPLIES_PREVIEW_LIMIT = 3;
export const MODERATION_REASON_MIN_LENGTH = 5;
export const MODERATION_REASON_MAX_LENGTH = 500;
export const REPORT_DETAILS_MAX_LENGTH = 500;

export const REPORT_REASON_VALUES = [
  'spam',
  'offensive',
  'off_topic',
  'misinformation',
  'other',
] as const;

export type ReportReasonValue = (typeof REPORT_REASON_VALUES)[number];

export const REPORT_REASON_LABELS: Record<ReportReasonValue, string> = {
  spam: 'Spam ou publicidade repetida',
  offensive: 'Linguagem ofensiva ou assédio',
  off_topic: 'Fora do tema do artigo',
  misinformation: 'Informação sem base ou enganosa',
  other: 'Outro motivo',
};

export const MODERATION_ACTION_VALUES = ['keep', 'hide', 'restore'] as const;

export type ModerationActionValue = (typeof MODERATION_ACTION_VALUES)[number];

export type PublicCommentStatus = 'VISIBLE' | 'HIDDEN' | 'REMOVED';
export type ModerationReportStatus = 'OPEN' | 'REVIEWED' | 'DISMISSED' | 'ACTIONED';

export interface DiscussionThreadRef {
  readonly id: string;
  readonly articleId: string;
}

export interface PublicCommentAuthor {
  readonly id: string;
  readonly displayName: string;
}

export interface PublicCommentRecord {
  readonly id: string;
  readonly articleId: string;
  readonly parentId: string | null;
  readonly status: PublicCommentStatus;
  readonly body: string | null;
  readonly version: number;
  readonly author: PublicCommentAuthor | null;
  readonly editedAt: string | null;
  readonly createdAt: string;
}

export interface PublicCommentThread extends PublicCommentRecord {
  readonly repliesPreview: readonly PublicCommentRecord[];
  readonly replyCount: number;
  readonly hasMoreReplies: boolean;
  readonly nextRepliesCursor: string | null;
}

export interface HubLatestCommentPreview {
  readonly id: string;
  readonly bodyPreview: string;
  readonly authorDisplayName: string;
  readonly createdAt: string;
}

export interface HubDiscussionSummary {
  readonly articleId: string;
  readonly articleSlug: string;
  readonly articleTitle: string;
  readonly topic: string | null;
  readonly publishedAt: string;
  readonly visibleCommentCount: number;
  readonly lastActivityAt: string;
  readonly latestComment: HubLatestCommentPreview | null;
}

export interface LastModerationDecisionSummary {
  readonly id: string;
  readonly action: ModerationActionValue;
  readonly reason: string;
  readonly moderatorDisplayName: string;
  readonly createdAt: string;
}

export interface ModerationQueueItem {
  readonly id: string;
  readonly commentId: string;
  readonly reason: ReportReasonValue;
  readonly details: string | null;
  readonly status: ModerationReportStatus;
  readonly commentVersion: number;
  readonly currentCommentVersion: number;
  readonly commentStatus: PublicCommentStatus;
  readonly commentBodyExcerpt: string;
  readonly commentAuthorDisplayName: string;
  readonly articleId: string;
  readonly articleSlug: string;
  readonly articleTitle: string;
  readonly openReportCount: number;
  readonly reporterUserId: string;
  readonly reporterDisplayName: string;
  readonly lastModerationAction: LastModerationDecisionSummary | null;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
}

export interface ModerationActionAuditRecord {
  readonly id: string;
  readonly commentId: string;
  readonly reportId: string | null;
  readonly moderatorUserId: string;
  readonly moderatorDisplayName: string;
  readonly action: ModerationActionValue;
  readonly reason: string;
  readonly previousStatus: PublicCommentStatus;
  readonly newStatus: PublicCommentStatus;
  readonly targetVersion: number;
  readonly newVersion: number;
  readonly requestId: string | null;
  readonly createdAt: string;
}

function hasDisallowedControlChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 127) {
      return true;
    }
    if (code < 32 && code !== 10 && code !== 9) {
      return true;
    }
  }
  return false;
}

/**
 * Valida texto simples de comentários e respostas (2 a 1500 caracteres após aparar espaços).
 */
export function validateCommentBody(
  raw: unknown,
):
  { readonly ok: true; readonly value: string } | { readonly ok: false; readonly message: string } {
  if (typeof raw !== 'string') {
    return { ok: false, message: 'Escreva o texto do comentário em texto simples.' };
  }

  const normalizedLineEndings = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (hasDisallowedControlChars(normalizedLineEndings)) {
    return { ok: false, message: 'O comentário contém caracteres de controle não permitidos.' };
  }

  if (normalizedLineEndings.length < COMMENT_MIN_LENGTH) {
    return {
      ok: false,
      message: `O comentário deve ter pelo menos ${COMMENT_MIN_LENGTH} caracteres úteis.`,
    };
  }

  if (normalizedLineEndings.length > COMMENT_MAX_LENGTH) {
    return {
      ok: false,
      message: `O comentário deve ter no máximo ${COMMENT_MAX_LENGTH} caracteres.`,
    };
  }

  return { ok: true, value: normalizedLineEndings };
}

export function validateModerationReason(
  raw: unknown,
):
  { readonly ok: true; readonly value: string } | { readonly ok: false; readonly message: string } {
  if (typeof raw !== 'string') {
    return { ok: false, message: 'Informe a justificativa da decisão de moderação.' };
  }
  const normalized = raw.replace(/\r\n?/g, ' ').replace(/\s+/g, ' ').trim();
  if (hasDisallowedControlChars(normalized)) {
    return { ok: false, message: 'A justificativa contém caracteres não permitidos.' };
  }
  if (normalized.length < MODERATION_REASON_MIN_LENGTH) {
    return {
      ok: false,
      message: `A justificativa deve ter pelo menos ${MODERATION_REASON_MIN_LENGTH} caracteres.`,
    };
  }
  if (normalized.length > MODERATION_REASON_MAX_LENGTH) {
    return {
      ok: false,
      message: `A justificativa deve ter no máximo ${MODERATION_REASON_MAX_LENGTH} caracteres.`,
    };
  }
  return { ok: true, value: normalized };
}

export function validateOptionalReportDetails(
  raw: unknown,
):
  | { readonly ok: true; readonly value: string | null }
  | { readonly ok: false; readonly message: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, message: 'O detalhamento adicional da denúncia deve ser texto.' };
  }
  const normalized = raw.replace(/\r\n?/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return { ok: true, value: null };
  }
  if (hasDisallowedControlChars(normalized)) {
    return { ok: false, message: 'O detalhamento contém caracteres não permitidos.' };
  }
  if (normalized.length > REPORT_DETAILS_MAX_LENGTH) {
    return {
      ok: false,
      message: `O detalhamento deve ter no máximo ${REPORT_DETAILS_MAX_LENGTH} caracteres.`,
    };
  }
  return { ok: true, value: normalized };
}

export function parseReportReason(raw: unknown): ReportReasonValue | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const normalized = raw.trim().toLowerCase();
  if ((REPORT_REASON_VALUES as readonly string[]).includes(normalized)) {
    return normalized as ReportReasonValue;
  }
  return null;
}

export function parseModerationAction(raw: unknown): ModerationActionValue | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const normalized = raw.trim().toLowerCase();
  if ((MODERATION_ACTION_VALUES as readonly string[]).includes(normalized)) {
    return normalized as ModerationActionValue;
  }
  return null;
}

export function computeCommentRequestHash(input: {
  readonly articleId: string;
  readonly parentId: string | null;
  readonly body: string;
}): string {
  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        articleId: input.articleId,
        parentId: input.parentId,
        body: input.body,
      }),
    )
    .digest('hex');
}

export function buildExcerpt(text: string, maxLen = 140): string {
  const singleLine = text.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxLen) {
    return singleLine;
  }
  return `${singleLine.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Projeta comentário para leitura pública removendo texto e autor quando não estiver VISIBLE.
 */
export function sanitizePublicComment(raw: {
  readonly id: string;
  readonly articleId: string;
  readonly parentId: string | null;
  readonly status: PublicCommentStatus;
  readonly body: string;
  readonly version: number;
  readonly authorUserId: string;
  readonly authorDisplayName: string;
  readonly editedAt: Date | null;
  readonly createdAt: Date;
}): PublicCommentRecord {
  if (raw.status !== 'VISIBLE') {
    return {
      id: raw.id,
      articleId: raw.articleId,
      parentId: raw.parentId,
      status: raw.status,
      body: null,
      version: raw.version,
      author: null,
      editedAt: null,
      createdAt: raw.createdAt.toISOString(),
    };
  }

  return {
    id: raw.id,
    articleId: raw.articleId,
    parentId: raw.parentId,
    status: 'VISIBLE',
    body: raw.body,
    version: raw.version,
    author: {
      id: raw.authorUserId,
      displayName: raw.authorDisplayName,
    },
    editedAt: raw.editedAt ? raw.editedAt.toISOString() : null,
    createdAt: raw.createdAt.toISOString(),
  };
}
