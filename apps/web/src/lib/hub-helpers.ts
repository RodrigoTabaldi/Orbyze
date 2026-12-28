import type { ModerationAction, PublicComment, ReportReason } from '@orbyze/contracts';

export const HUB_COMMENT_MIN_LENGTH = 2;
export const HUB_COMMENT_MAX_LENGTH = 1500;
export const HUB_RATE_LIMIT_PER_MINUTE = 5;

export const REPORT_REASON_OPTIONS: ReadonlyArray<{
  readonly value: ReportReason;
  readonly label: string;
}> = [
  { value: 'spam', label: 'Spam ou publicidade repetida' },
  { value: 'offensive', label: 'Linguagem ofensiva ou assédio' },
  { value: 'off_topic', label: 'Fora do assunto do artigo' },
  { value: 'misinformation', label: 'Informação sem fonte ou enganosa' },
  { value: 'other', label: 'Outro motivo' },
];

export const REPORT_REASON_LABEL_MAP: Record<string, string> = {
  spam: 'Spam / publicidade repetida',
  offensive: 'Linguagem ofensiva',
  off_topic: 'Fora do assunto',
  misinformation: 'Informação sem base',
  other: 'Outro motivo',
};

export const REPORT_STATUS_LABEL_MAP: Record<string, string> = {
  OPEN: 'Em aberto',
  REVIEWED: 'Em análise',
  DISMISSED: 'Mantido / arquivado',
  ACTIONED: 'Ocultado',
};

export const MODERATION_ACTION_LABEL_MAP: Record<ModerationAction, string> = {
  keep: 'Manter visível',
  hide: 'Ocultar comentário',
  restore: 'Restaurar visibilidade',
};

export const HUB_GUIDELINES: readonly string[] = [
  'Escreva em texto simples (2 a 1.500 caracteres) e mencione trechos ou critérios concretos do artigo.',
  'Limite de até 5 publicações por minuto por conta autenticada com e-mail confirmado.',
  'Críticas devem focar ideias, fontes e testes práticos — sem ataques pessoais, spam ou dados sensíveis.',
  'Comentários denunciados passam pela fila privada de moderação; ao ocultar uma raiz, respostas válidas continuam preservadas.',
];

export function formatUtcDateTimePtBr(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(parsed);
}

export function buildHubCommentPermalink(articleSlug: string, commentId: string): string {
  return `/radar/${encodeURIComponent(articleSlug)}?comment=${encodeURIComponent(commentId)}#${encodeURIComponent(commentId)}`;
}

export function generateCommentIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `hub-${crypto.randomUUID()}`;
  }
  return `hub-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isCommentHidden(comment: Pick<PublicComment, 'status'>): boolean {
  return comment.status !== 'VISIBLE';
}
