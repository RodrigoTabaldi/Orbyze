import type { CurrentUserProfile } from '@orbyze/contracts';

export const KIND_LABELS: Record<string, string> = {
  ARTICLE: 'Artigo',
  CONCEPT: 'Conceito',
  GUIDE: 'Guia',
  EXERCISE: 'Exercício',
  TOOL: 'Ferramenta',
};

export const PUBLIC_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Rascunho',
  PUBLISHED: 'Publicado',
  ARCHIVED: 'Arquivado',
};

export const REVISION_STATE_LABELS: Record<string, string> = {
  DRAFT: 'Rascunho',
  IN_REVIEW: 'Em revisão',
  PUBLISHED: 'Publicado',
  ARCHIVED: 'Arquivado',
};

export function hasEditorialAccess(profile: CurrentUserProfile | null): boolean {
  if (!profile) {
    return false;
  }
  return profile.roles.includes('editor') && profile.emailVerified;
}

export function extractPlainTextFromTiptapJson(node: unknown): string {
  if (!node || typeof node !== 'object') {
    return '';
  }
  const obj = node as Record<string, unknown>;
  if (obj.type === 'text' && typeof obj.text === 'string') {
    return obj.text;
  }
  if (obj.type === 'hardBreak' || obj.type === 'horizontalRule') {
    return '\n';
  }
  if (obj.type === 'embed') {
    const attrs = obj.attrs as Record<string, unknown> | undefined;
    return typeof attrs?.title === 'string' ? attrs.title : '';
  }
  const children = Array.isArray(obj.content) ? obj.content : [];
  const isContainer =
    obj.type === 'doc' ||
    obj.type === 'blockquote' ||
    obj.type === 'bulletList' ||
    obj.type === 'orderedList' ||
    obj.type === 'listItem';
  const parts = children.map(extractPlainTextFromTiptapJson);
  return isContainer ? parts.join('\n') : parts.join('');
}

export function countWordsInTiptapJson(node: unknown): number {
  const text = extractPlainTextFromTiptapJson(node).trim();
  if (!text) {
    return 0;
  }
  return text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}
