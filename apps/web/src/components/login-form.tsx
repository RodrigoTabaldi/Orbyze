'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { sanitizeReturnUrl, translateAuthError } from '@/lib/auth-helpers';

interface LoginFormProps {
  readonly returnTo: string;
  readonly googleEnabled: boolean;
  readonly sessionExpiredNotice: boolean;
}

interface FieldErrors {
  email?: string;
  password?: string;
}

const subscribeHydration = () => () => {};
const hydratedSnapshot = () => true;
const serverSnapshot = () => false;

export function LoginForm({ returnTo, googleEnabled, sessionExpiredNotice }: LoginFormProps) {
  const router = useRouter();
  const safeReturnTo = sanitizeReturnUrl(returnTo, '/conta');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const hydrated = useSyncExternalStore(subscribeHydration, hydratedSnapshot, serverSnapshot);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: FieldErrors = {};
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Informe um endereço de e-mail válido.';
    }
    if (!password) {
      nextErrors.password = 'Informe sua senha.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/sign-in/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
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

      router.push(safeReturnTo);
      router.refresh();
    } catch {
      setFormError('Não foi possível conectar ao servidor. Tente novamente em instantes.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {sessionExpiredNotice ? (
        <div
          role="status"
          className="border border-[#000000] bg-[#F2F2F2] p-4 text-sm text-[#000000]"
        >
          <p className="font-bold">Sessão expirada</p>
          <p className="mt-1 text-[#595959]">
            Entre novamente para retomar o envio com seu rascunho local preservado.
          </p>
        </div>
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="border-2 border-[#000000] bg-[#F2F2F2] p-4 text-sm text-[#000000]"
        >
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider">
            ERRO DE ACESSO
          </p>
          <p className="mt-1">{formError}</p>
        </div>
      ) : null}

      <div>
        <label htmlFor="login-email" className="block text-sm font-bold text-[#000000]">
          E-mail
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          disabled={!hydrated}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
          className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
        />
        {fieldErrors.email ? (
          <p
            id="login-email-error"
            role="alert"
            className="mt-1.5 text-sm font-medium text-[#000000]"
          >
            Erro: {fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="login-password" className="block text-sm font-bold text-[#000000]">
            Senha
          </label>
          <Link
            href="/recuperar-senha"
            className="text-sm text-[#595959] underline underline-offset-4 hover:text-[#000000]"
          >
            Esqueci minha senha
          </Link>
        </div>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={!hydrated}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(fieldErrors.password)}
          aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
          className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
        />
        {fieldErrors.password ? (
          <p
            id="login-password-error"
            role="alert"
            className="mt-1.5 text-sm font-medium text-[#000000]"
          >
            Erro: {fieldErrors.password}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={!hydrated || submitting}
        className="min-h-[44px] w-full cursor-pointer bg-[#000000] px-5 py-3 text-base font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? 'Entrando...' : 'Entrar na Orbyze'}
      </button>

      {googleEnabled ? (
        <div className="border-t border-[#D9D9D9] pt-5">
          <a
            href={`/api/auth/sign-in/social?provider=google&callbackURL=${encodeURIComponent(safeReturnTo)}`}
            className="flex min-h-[44px] w-full items-center justify-center border border-[#000000] bg-[#FFFFFF] px-4 py-2.5 text-sm font-bold text-[#000000] hover:bg-[#F2F2F2]"
          >
            Continuar com Google
          </a>
        </div>
      ) : null}

      <div className="border-t border-[#D9D9D9] pt-5 text-sm text-[#595959]">
        Ainda não tem conta?{' '}
        <Link
          href={`/cadastro?returnTo=${encodeURIComponent(safeReturnTo)}`}
          className="font-bold text-[#000000] underline underline-offset-4"
        >
          Criar conta gratuita
        </Link>
      </div>
    </form>
  );
}
