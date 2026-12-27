import { headers } from 'next/headers';
import {
  createOrbyzePublicClient,
  type CurrentUserProfile,
  type PublicAuthConfig,
} from '@orbyze/contracts';
import { loadWebEnv } from '../config/env';

/**
 * Consulta o perfil da sessão atual no servidor encaminhando APENAS o cabeçalho
 * Cookie (e x-request-id) da requisição atual, sem cliente global nem cache.
 */
export async function getServerCurrentProfile(): Promise<CurrentUserProfile | null> {
  const incomingHeaders = await headers();
  const cookieHeader = incomingHeaders.get('cookie');
  if (!cookieHeader || cookieHeader.trim().length === 0) {
    return null;
  }

  const requestId = incomingHeaders.get('x-request-id');
  const forwardedHeaders: Record<string, string> = {
    cookie: cookieHeader,
  };
  if (requestId) {
    forwardedHeaders['x-request-id'] = requestId;
  }

  const env = loadWebEnv();
  const client = createOrbyzePublicClient({
    baseUrl: env.API_INTERNAL_URL,
    timeoutMs: 3000,
  });

  const result = await client.getCurrentProfile({ headers: forwardedHeaders });
  return result.ok ? result.data : null;
}

export async function getServerPublicAuthConfig(): Promise<PublicAuthConfig> {
  const env = loadWebEnv();
  const client = createOrbyzePublicClient({
    baseUrl: env.API_INTERNAL_URL,
    timeoutMs: 3000,
  });

  const result = await client.getPublicAuthConfig();
  if (result.ok) {
    return result.data;
  }

  return {
    googleEnabled: false,
    verificationResendCooldownSeconds: 60,
  };
}
