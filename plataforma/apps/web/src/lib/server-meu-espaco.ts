import { headers } from 'next/headers';
import { createOrbyzePublicClient, type MeuEspacoDashboardResponse } from '@orbyze/contracts';

function resolveServerApiBaseUrl(): string {
  return (
    process.env.API_INTERNAL_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    'http://127.0.0.1:3001'
  );
}

export async function getServerMeuEspacoDashboard(): Promise<MeuEspacoDashboardResponse | null> {
  const incomingHeaders = await headers();
  const cookie = incomingHeaders.get('cookie');
  const forwardedHeaders: Record<string, string> = {};
  if (cookie) {
    forwardedHeaders.cookie = cookie;
  }
  const requestId = incomingHeaders.get('x-request-id');
  if (requestId) {
    forwardedHeaders['x-request-id'] = requestId;
  }

  const client = createOrbyzePublicClient({
    baseUrl: resolveServerApiBaseUrl(),
    timeoutMs: 8_000,
  });

  const result = await client.getMeuEspacoDashboard({
    headers: forwardedHeaders,
    credentials: 'include',
  });

  if (!result.ok) {
    return null;
  }
  return result.data;
}
