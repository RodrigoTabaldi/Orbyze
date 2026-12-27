'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { maskEmail, sanitizeReturnUrl, translateAuthError } from '@/lib/auth-helpers';

interface SignupFormProps {
  readonly returnTo: string;
  readonly resendCooldownSeconds: number;
}

interface FieldErrors {
  displayName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function SignupForm({ returnTo, resendCooldownSeconds }: SignupFormProps) {
  const safeReturnTo = sanitizeReturnUrl(returnTo, '/conta');

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownLeft <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCooldownLeft((current) => (current <= 1 ? 0 : current - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownLeft]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: FieldErrors = {};
    const trimmedName = displayName.trim().replace(/\s+/g, ' ');
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      nextErrors.displayName = 'Informe um nome de exibição entre 2 e 80 caracteres.';
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Informe um endereço de e-mail válido.';
    }
    if (password.length < 8) {
      nextErrors.password = 'Crie uma senha com pelo menos 8 caracteres.';
    } else if (password.length > 128) {
      nextErrors.password = 'A senha deve ter no máximo 128 caracteres.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'A confirmação da senha precisa ser idêntica.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/sign-up/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        code?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        setFormError(translateAuthError(payload?.code, payload?.message));
        return;
      }

      setRegisteredEmail(trimmedEmail);
      setCooldownLeft(resendCooldownSeconds);
    } catch {
      setFormError('Não foi possível concluir o cadastro agora. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendConfirmation() {
    if (!registeredEmail || cooldownLeft > 0 || resending) {
      return;
    }

    setResending(true);
    setResendMessage(null);
    setResendError(null);

    try {
      const response = await fetch('/api/auth/send-verification-email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          email: registeredEmail,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        code?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        setResendError(translateAuthError(payload?.code, payload?.message));
        return;
      }

      setResendMessage('Enviamos um novo link de confirmação para o seu endereço de e-mail.');
      setCooldownLeft(resendCooldownSeconds);
    } catch {
      setResendError('Não foi possível reenviar a mensagem agora. Tente novamente.');
    } finally {
      setResending(false);
    }
  }

  if (registeredEmail) {
    return (
      <div className="space-y-6" aria-live="polite">
        <div className="border-2 border-[#000000] bg-[#F2F2F2] p-5">
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
            CADASTRO CRIADO · CONFIRME SEU E-MAIL
          </p>
          <p className="mt-2 text-base text-[#000000]">
            Enviamos um link de confirmação de uso único para{' '}
            <strong className="font-mono-label">{maskEmail(registeredEmail)}</strong>.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#595959]">
            Enquanto aguarda a confirmação, você já pode continuar lendo conteúdos e praticando
            exercícios. A confirmação de e-mail será exigida para comentar no Hub e para funções
            editoriais ou administrativas.
          </p>
        </div>

        {resendMessage ? (
          <p
            role="status"
            className="border border-[#000000] bg-[#FFFFFF] p-3 text-sm text-[#000000]"
          >
            {resendMessage}
          </p>
        ) : null}

        {resendError ? (
          <p
            role="alert"
            className="border-2 border-[#000000] bg-[#F2F2F2] p-3 text-sm text-[#000000]"
          >
            Erro: {resendError}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleResendConfirmation}
            disabled={cooldownLeft > 0 || resending}
            className="min-h-[44px] flex-1 cursor-pointer border border-[#000000] bg-[#FFFFFF] px-4 py-2.5 text-sm font-bold text-[#000000] transition-colors hover:bg-[#F2F2F2] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {resending
              ? 'Reenviando...'
              : cooldownLeft > 0
                ? `Reenviar confirmação em ${cooldownLeft}s`
                : 'Reenviar e-mail de confirmação'}
          </button>

          <Link
            href={safeReturnTo}
            className="flex min-h-[44px] flex-1 items-center justify-center bg-[#000000] px-4 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424]"
          >
            Continuar na Orbyze
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError ? (
        <div
          role="alert"
          className="border-2 border-[#000000] bg-[#F2F2F2] p-4 text-sm text-[#000000]"
        >
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider">
            ERRO NO CADASTRO
          </p>
          <p className="mt-1">{formError}</p>
        </div>
      ) : null}

      <div>
        <label htmlFor="signup-name" className="block text-sm font-bold text-[#000000]">
          Nome de exibição
        </label>
        <input
          id="signup-name"
          name="displayName"
          type="text"
          autoComplete="name"
          required
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          aria-invalid={Boolean(fieldErrors.displayName)}
          aria-describedby={fieldErrors.displayName ? 'signup-name-error' : undefined}
          className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
        />
        {fieldErrors.displayName ? (
          <p
            id="signup-name-error"
            role="alert"
            className="mt-1.5 text-sm font-medium text-[#000000]"
          >
            Erro: {fieldErrors.displayName}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="signup-email" className="block text-sm font-bold text-[#000000]">
          E-mail
        </label>
        <input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
          className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
        />
        {fieldErrors.email ? (
          <p
            id="signup-email-error"
            role="alert"
            className="mt-1.5 text-sm font-medium text-[#000000]"
          >
            Erro: {fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="signup-password" className="block text-sm font-bold text-[#000000]">
          Senha (mínimo de 8 caracteres)
        </label>
        <input
          id="signup-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(fieldErrors.password)}
          aria-describedby={fieldErrors.password ? 'signup-password-error' : undefined}
          className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
        />
        {fieldErrors.password ? (
          <p
            id="signup-password-error"
            role="alert"
            className="mt-1.5 text-sm font-medium text-[#000000]"
          >
            Erro: {fieldErrors.password}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="signup-confirm-password" className="block text-sm font-bold text-[#000000]">
          Confirmar senha
        </label>
        <input
          id="signup-confirm-password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          aria-invalid={Boolean(fieldErrors.confirmPassword)}
          aria-describedby={
            fieldErrors.confirmPassword ? 'signup-confirm-password-error' : undefined
          }
          className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
        />
        {fieldErrors.confirmPassword ? (
          <p
            id="signup-confirm-password-error"
            role="alert"
            className="mt-1.5 text-sm font-medium text-[#000000]"
          >
            Erro: {fieldErrors.confirmPassword}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="min-h-[44px] w-full cursor-pointer bg-[#000000] px-5 py-3 text-base font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? 'Criando conta...' : 'Criar conta gratuita'}
      </button>

      <div className="border-t border-[#D9D9D9] pt-5 text-sm text-[#595959]">
        Já possui uma conta?{' '}
        <Link
          href={`/entrar?returnTo=${encodeURIComponent(safeReturnTo)}`}
          className="font-bold text-[#000000] underline underline-offset-4"
        >
          Entrar
        </Link>
      </div>
    </form>
  );
}
