import { headers } from 'next/headers';
import {
  createOrbyzePublicClient,
  type CurrentUserProfile,
  type ModerationActionAudit,
  type ModerationQueueItem,
} from '@orbyze/contracts';
import { loadWebEnv } from '@/config/env';

export function hasModeratorAccess(profile: CurrentUserProfile | null): boolean {
  if (!profile) {
    return false;
  }
  return profile.roles.includes('moderator') && profile.emailVerified;
}

async function createServerModerationClient() {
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

export async function fetchServerModerationQueue(
  query: { status?: 'OPEN' | 'ALL'; limit?: number } = { status: 'OPEN', limit: 30 },
): Promise<{ items: ModerationQueueItem[]; errorMessage: string | null }> {
  const { client, headers: reqHeaders } = await createServerModerationClient();
  const res = await client.listModerationReports(query, { headers: reqHeaders });
  if (!res.ok) {
    return { items: [], errorMessage: res.errorMessage };
  }
  return { items: res.data.items, errorMessage: null };
}

export async function fetchServerModerationActions(
  limit = 20,
): Promise<{ items: ModerationActionAudit[]; errorMessage: string | null }> {
  const { client, headers: reqHeaders } = await createServerModerationClient();
  const res = await client.listModerationActions({ limit }, { headers: reqHeaders });
  if (!res.ok) {
    return { items: [], errorMessage: res.errorMessage };
  }
  return { items: res.data.items, errorMessage: null };
}
