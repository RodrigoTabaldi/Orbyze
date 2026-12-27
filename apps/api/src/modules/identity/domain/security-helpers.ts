const AUTH_LOOP_PATHS = new Set([
  '/entrar',
  '/cadastro',
  '/recuperar-senha',
  '/redefinir-senha',
  '/conta/verificar-email',
]);

/**
 * Mascara um endereço de e-mail para exibição segura após o cadastro/confirmação.
 * Exemplo: "maria.silva@exemplo.com" -> "m***a@exemplo.com"
 */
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

function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}

/**
 * Permite apenas destinos internos relativos seguros no retorno ao site.
 * Bloqueia URLs absolutas, protocolo-relativas (//), backslashes, javascript: e loops de auth.
 */
export function sanitizeReturnUrl(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || typeof raw !== 'string') {
    return fallback;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 512) {
    return fallback;
  }

  // Rejeita caracteres de controle ou espaços brutos de injeção
  if (hasControlCharacters(trimmed)) {
    return fallback;
  }

  // Deve começar com uma única barra "/" e nunca "//" ou "/\"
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

export function validateDisplayName(
  raw: unknown,
):
  { readonly ok: true; readonly value: string } | { readonly ok: false; readonly message: string } {
  if (typeof raw !== 'string') {
    return { ok: false, message: 'Informe um nome de exibição válido.' };
  }

  if (hasControlCharacters(raw)) {
    return { ok: false, message: 'O nome de exibição contém caracteres inválidos.' };
  }

  const normalized = raw.trim().replace(/ +/g, ' ');
  if (normalized.length < 2) {
    return { ok: false, message: 'O nome de exibição deve ter pelo menos 2 caracteres.' };
  }
  if (normalized.length > 80) {
    return { ok: false, message: 'O nome de exibição deve ter no máximo 80 caracteres.' };
  }

  return { ok: true, value: normalized };
}
