const REDACTED_KEYS = new Set([
  'authorization',
  'cookie',
  'cookies',
  'set-cookie',
  'password',
  'senha',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'apikey',
  'api_key',
  'credentials',
  'body',
  'commentbody',
  'usertext',
  'answer',
  'selectedoption',
  'exerciseresponse',
  'email',
]);

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (REDACTED_KEYS.has(normalized)) {
    return true;
  }
  return (
    normalized.includes('password') ||
    normalized.includes('secret') ||
    normalized.includes('token') ||
    normalized.includes('cookie') ||
    normalized.includes('authorization') ||
    normalized.includes('answer')
  );
}

/**
 * Remove cookies, credenciais, textos de usuários e respostas de exercícios de objetos de log.
 */
export function sanitizeLogPayload(input: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(input)) {
    if (isSensitiveKey(key)) {
      continue;
    }

    if (value && typeof value === 'object' && !Array.isArray(value)) {
      sanitized[key] = sanitizeLogPayload(value as Record<string, unknown>);
      continue;
    }

    sanitized[key] = value;
  }

  return sanitized;
}

const REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{4,64}$/;

export function normalizeIncomingRequestId(rawHeader: unknown): string | null {
  if (typeof rawHeader !== 'string') {
    return null;
  }
  const trimmed = rawHeader.trim();
  if (!REQUEST_ID_PATTERN.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function sanitizeUrlPath(rawUrl: string): string {
  const [pathname] = rawUrl.split('?');
  return pathname || '/';
}
