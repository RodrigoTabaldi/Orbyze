'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { translateAuthError } from '@/lib/auth-helpers';

interface ResetPasswordFormProps {
  readonly token: string | null;
}

interface FieldErrors {
  password?: string;
  confirmPassword?: string;
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  if (!token) {
    return (
      <div role="alert" className="space-y-6">
        <div className="border-2 border-[#000000] bg-[#F2F2F2] p-5">
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
            LINK INVÁLIDO OU EXPIRADO
          </p>
          <p className="mt-2 text-sm text-[#595959]">
            Este link de redefinição está incompleto ou já expirou. Solicite um novo link para
            alterar sua senha.
          </p>
        </div>

        <Link
          href="/recuperar-senha"
          className="flex min-h-[44px] w-full items-center justify-center bg-[#000000] px-5 py-3 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
        >
          Solicitar novo link
        </Link>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: FieldErrors = {};
    if (password.length < 8) {
      nextErrors.password = 'A nova senha deve ter pelo menos 8 caracteres.';
    } else if (password.length > 128) {
      nextErrors.password = 'A nova senha deve ter no máximo 128 caracteres.';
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
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          token,
          newPassword: password,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        code?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        setFormError(translateAuthError(payload?.code ?? 'INVALID_TOKEN', payload?.message));
        return;
      }

      setCompleted(true);
    } catch {
      setFormError('Não foi possível redefinir a senha agora. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  }

  if (completed) {
    return (
      <div role="status" aria-live="polite" className="space-y-6">
        <div className="border-2 border-[#000000] bg-[#F2F2F2] p-5">
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
            SENHA ATUALIZADA
          </p>
          <p className="mt-2 text-base text-[#000000]">
            Sua nova senha foi salva e todas as sessões anteriores foram encerradas por segurança.
          </p>
        </div>

        <Link
          href="/entrar"
          className="flex min-h-[44px] w-full items-center justify-center bg-[#000000] px-5 py-3 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
        >
          Entrar com a nova senha
        </Link>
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
            ERRO NA REDEFINIÇÃO
          </p>
          <p className="mt-1">{formError}</p>
        </div>
      ) : null}

      <div>
        <label htmlFor="reset-password" className="block text-sm font-bold text-[#000000]">
          Nova senha (mínimo de 8 caracteres)
        </label>
        <input
          id="reset-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(fieldErrors.password)}
          aria-describedby={fieldErrors.password ? 'reset-password-error' : undefined}
          className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
        />
        {fieldErrors.password ? (
          <p
            id="reset-password-error"
            role="alert"
            className="mt-1.5 text-sm font-medium text-[#000000]"
          >
            Erro: {fieldErrors.password}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="reset-confirm-password" className="block text-sm font-bold text-[#000000]">
          Confirmar nova senha
        </label>
        <input
          id="reset-confirm-password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          aria-invalid={Boolean(fieldErrors.confirmPassword)}
          aria-describedby={
            fieldErrors.confirmPassword ? 'reset-confirm-password-error' : undefined
          }
          className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
        />
        {fieldErrors.confirmPassword ? (
          <p
            id="reset-confirm-password-error"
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
        {submitting ? 'Salvando nova senha...' : 'Salvar nova senha'}
      </button>
    </form>
  );
}
