import { describe, expect, it } from 'vitest';
import { maskEmail, sanitizeReturnUrl, translateAuthError } from '../src/lib/auth-helpers';

describe('Utilitários de autenticação do frontend', () => {
  it('permite apenas destinos internos válidos em sanitizeReturnUrl', () => {
    expect(sanitizeReturnUrl('/conta')).toBe('/conta');
    expect(sanitizeReturnUrl('/dev/artigos?topic=trabalho#lista')).toBe(
      '/dev/artigos?topic=trabalho#lista',
    );
    expect(sanitizeReturnUrl('https://evil.example/phish', '/conta')).toBe('/conta');
    expect(sanitizeReturnUrl('//evil.example/phish', '/conta')).toBe('/conta');
    expect(sanitizeReturnUrl('/\\evil.example', '/conta')).toBe('/conta');
    expect(sanitizeReturnUrl('javascript:alert(1)', '/conta')).toBe('/conta');
    expect(sanitizeReturnUrl('/entrar', '/conta')).toBe('/conta');
  });

  it('mascara endereços de e-mail preservando domínio', () => {
    expect(maskEmail('joao.souza@exemplo.com')).toBe('j***a@exemplo.com');
    expect(maskEmail('ok@orbyze.dev')).toBe('o***@orbyze.dev');
  });

  it('traduz códigos do provedor para mensagens acessíveis em português', () => {
    expect(translateAuthError('INVALID_EMAIL_OR_PASSWORD')).toContain('incorretos');
    expect(translateAuthError('TOKEN_ALREADY_USED')).toBe('Link inválido ou já utilizado.');
    expect(translateAuthError('TOO_MANY_REQUESTS')).toContain('Muitas tentativas');
  });
});
