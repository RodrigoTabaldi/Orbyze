import crypto from 'node:crypto';

export const VISITOR_COOKIE_NAME = 'orbyze_visitor_id';

export function hashVisitorToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signVisitorCookieValue(rawToken: string, secret: string): string {
  const sig = crypto.createHmac('sha256', secret).update(rawToken).digest('base64url');
  return `${rawToken}.${sig}`;
}

function parseCookieHeader(cookieHeader: string | string[] | undefined): Map<string, string> {
  const map = new Map<string, string>();
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
  if (!raw) {
    return map;
  }
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) {
      continue;
    }
    const name = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (name && value) {
      try {
        map.set(name, decodeURIComponent(value));
      } catch {
        map.set(name, value);
      }
    }
  }
  return map;
}

/**
 * Extrai e verifica o cookie visitante assinado pelo servidor (ou token opaco legado em testes)
 * e devolve seu hash SHA-256 para consulta em `actors.visitor_token_hash`.
 */
export function resolveVisitorTokenHashFromHeaders(
  headers: Record<string, string | string[] | undefined>,
  secret: string,
): string | null {
  const cookies = parseCookieHeader(headers.cookie ?? headers.Cookie);
  const rawValue = cookies.get(VISITOR_COOKIE_NAME);
  if (!rawValue || rawValue.length > 256) {
    return null;
  }

  const dotIndex = rawValue.lastIndexOf('.');
  if (dotIndex > 0) {
    const tokenPart = rawValue.slice(0, dotIndex);
    const sigPart = rawValue.slice(dotIndex + 1);
    const expectedSig = crypto.createHmac('sha256', secret).update(tokenPart).digest('base64url');
    const a = Buffer.from(sigPart);
    const b = Buffer.from(expectedSig);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return hashVisitorToken(tokenPart);
    }
    return null;
  }

  return null;
}
