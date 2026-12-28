import { headers } from 'next/headers';
import {
  createOrbyzePublicClient,
  type AdminContentDetail,
  type AdminContentListItem,
  type AdminContentPreview,
  type CurrentUserProfile,
  type EditorialPendenciesResponse,
  type EditorialReferencesResponse,
} from '@orbyze/contracts';
import { loadWebEnv } from '@/config/env';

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

async function createServerEditorialClient() {
  const incomingHeaders = await headers();
  const cookieHeader = incomingHeaders.get('cookie') ?? '';
  const requestId = incomingHeaders.get('x-request-id');
  const forwardedHeaders: Record<string, string> = {};
  if (cookieHeader) {
    forwardedHeaders.cookie = cookieHeader;
  }
  if (requestId) {
    forwardedHeaders['x-request-id'] = requestId;
  }

  const env = loadWebEnv();
  const client = createOrbyzePublicClient({
    baseUrl: env.API_INTERNAL_URL,
    timeoutMs: 5000,
  });

  return { client, headers: forwardedHeaders };
}

export async function fetchServerAdminContents(query: {
  kind?: string;
  authorId?: string;
  status?: string;
  workingState?: string;
  dateFrom?: string;
  dateTo?: string;
  q?: string;
}): Promise<AdminContentListItem[]> {
  const { client, headers: reqHeaders } = await createServerEditorialClient();
  const res = await client.listAdminContents(query, { headers: reqHeaders });
  return res.ok ? res.data.items : [];
}

export async function fetchServerAdminContentDetail(
  id: string,
): Promise<AdminContentDetail | null> {
  const { client, headers: reqHeaders } = await createServerEditorialClient();
  const res = await client.getAdminContentDetail(id, { headers: reqHeaders });
  return res.ok ? res.data : null;
}

export async function fetchServerAdminContentPreview(
  id: string,
  revisionId?: string,
): Promise<AdminContentPreview | null> {
  const { client, headers: reqHeaders } = await createServerEditorialClient();
  const res = await client.getAdminContentPreview(id, revisionId, { headers: reqHeaders });
  return res.ok ? res.data : null;
}

export async function fetchServerEditorialPendencies(): Promise<EditorialPendenciesResponse | null> {
  const { client, headers: reqHeaders } = await createServerEditorialClient();
  const res = await client.getEditorialPendencies({ headers: reqHeaders });
  return res.ok ? res.data : null;
}

export async function fetchServerEditorialReferences(): Promise<EditorialReferencesResponse> {
  const { client, headers: reqHeaders } = await createServerEditorialClient();
  const res = await client.getEditorialReferences({ headers: reqHeaders });
  if (res.ok) {
    return res.data;
  }
  return {
    topics: [],
    authors: [],
    concepts: [],
    guides: [],
    exercises: [],
  };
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
