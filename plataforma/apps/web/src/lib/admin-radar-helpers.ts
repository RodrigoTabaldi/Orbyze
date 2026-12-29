import { headers } from 'next/headers';
import {
  createOrbyzePublicClient,
  type RadarEditorialPitch,
  type RadarPitchDetailResponse,
} from '@orbyze/contracts';
import { loadWebEnv } from '@/config/env';

async function createServerRadarAdminClient() {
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
  return createOrbyzePublicClient({
    baseUrl: env.API_INTERNAL_URL,
    headers: forwardedHeaders,
  });
}

export async function fetchServerAdminRadarPitches(query: {
  status?: string;
  aiUsed?: boolean;
  q?: string;
}): Promise<RadarEditorialPitch[]> {
  const client = await createServerRadarAdminClient();
  const res = await client.listAdminRadarPitches(query);
  if (!res.ok) {
    return [];
  }
  return res.data.items;
}

export async function fetchServerAdminRadarPitchDetail(
  id: string,
): Promise<RadarPitchDetailResponse | null> {
  const client = await createServerRadarAdminClient();
  const res = await client.getAdminRadarPitchDetail(id);
  if (!res.ok) {
    return null;
  }
  return res.data;
}
