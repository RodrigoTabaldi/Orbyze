import type { UserRole } from '@orbyze/contracts';

const AUTH_LOOP_PATHS = new Set([
  '/entrar',
  '/cadastro',
  '/recuperar-senha',
  '/redefinir-senha',
  '/conta/verificar-email',
]);

function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}

export function sanitizeReturnUrl(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || typeof raw !== 'string') {
    return fallback;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 512) {
    return fallback;
  }
  if (hasControlCharacters(trimmed)) {
    return fallback;
  }
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, 'https://orbyze.invalid');
    if (parsed.origin !== 'https://orbyze.invalid') {
      return fallback;
    }
    const normalizedPath = parsed.pathname.replace(/\/+$/, '') || '/';
    if (AUTH_LOOP_PATHS.has(normalizedPath)) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function maskEmail(rawEmail: string): string {
  const trimmed = rawEmail.trim().toLowerCase();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) {
    return '***';
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (!domain) {
    return '***';
  }
  if (local.length <= 2) {
    return `${local[0] ?? '*'}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export const ROLE_LABELS_PT: Record<UserRole, string> = {
  member: 'Membro',
  editor: 'Editor',
  moderator: 'Moderador',
  admin: 'Administrador',
};

export function translateAuthError(code: string | undefined, fallbackMessage?: string): string {
  switch (code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
    case 'INVALID_CREDENTIALS':
      return 'E-mail ou senha incorretos. Confira os dados e tente novamente.';
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'Já existe uma conta cadastrada com este e-mail. Tente entrar ou recuperar o acesso.';
    case 'PASSWORD_TOO_SHORT':
      return 'A senha deve ter pelo menos 8 caracteres.';
    case 'PASSWORD_TOO_LONG':
      return 'A senha excede o limite máximo de 128 caracteres.';
    case 'INVALID_EMAIL':
      return 'Informe um endereço de e-mail válido.';
    case 'TOKEN_EXPIRED':
    case 'INVALID_TOKEN':
    case 'TOKEN_ALREADY_USED':
      return 'Link inválido ou já utilizado.';
    case 'RESEND_COOLDOWN':
      return fallbackMessage || 'Aguarde alguns segundos antes de reenviar a confirmação.';
    case 'TOO_MANY_REQUESTS':
      return 'Muitas tentativas em sequência. Aguarde um instante antes de tentar novamente.';
    case 'EMAIL_ALREADY_VERIFIED':
      return 'Este endereço de e-mail já foi confirmado.';
    default:
      return fallbackMessage || 'Não foi possível concluir a solicitação. Tente novamente.';
  }
}
