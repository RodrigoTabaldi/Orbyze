'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { translateAuthError } from '@/lib/auth-helpers';

const NEUTRAL_RECOVERY_MESSAGE =
  'Se este endereço estiver cadastrado na Orbyze, enviaremos um link de redefinição de uso único com validade limitada.';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFieldError('Informe um endereço de e-mail válido.');
      return;
    }

    setFieldError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          email: trimmedEmail,
          redirectTo: '/redefinir-senha',
        }),
      });

      if (response.status === 429) {
        const payload = (await response.json().catch(() => null)) as {
          code?: string;
          message?: string;
        } | null;
        setFormError(translateAuthError(payload?.code ?? 'TOO_MANY_REQUESTS', payload?.message));
        return;
      }

      // Resposta neutra idêntica para endereços conhecidos e desconhecidos.
      setSubmitted(true);
    } catch {
      setFormError('Não foi possível enviar o pedido agora. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div role="status" aria-live="polite" className="space-y-6">
        <div className="border-2 border-[#000000] bg-[#F2F2F2] p-5">
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
            PEDIDO REGISTRADO
          </p>
          <p className="mt-2 text-base leading-relaxed text-[#000000]">
            {NEUTRAL_RECOVERY_MESSAGE}
          </p>
        </div>

        <Link
          href="/entrar"
          className="flex min-h-[44px] w-full items-center justify-center bg-[#000000] px-5 py-3 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
        >
          Voltar para entrada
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
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider">ATENÇÃO</p>
          <p className="mt-1">{formError}</p>
        </div>
      ) : null}

      <div>
        <label htmlFor="recovery-email" className="block text-sm font-bold text-[#000000]">
          E-mail cadastrado
        </label>
        <input
          id="recovery-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(fieldError)}
          aria-describedby={fieldError ? 'recovery-email-error' : undefined}
          className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
        />
        {fieldError ? (
          <p
            id="recovery-email-error"
            role="alert"
            className="mt-1.5 text-sm font-medium text-[#000000]"
          >
            Erro: {fieldError}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="min-h-[44px] w-full cursor-pointer bg-[#000000] px-5 py-3 text-base font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? 'Enviando...' : 'Enviar link de recuperação'}
      </button>

      <div className="border-t border-[#D9D9D9] pt-5 text-sm text-[#595959]">
        Lembrou sua senha?{' '}
        <Link href="/entrar" className="font-bold text-[#000000] underline underline-offset-4">
          Voltar para entrada
        </Link>
      </div>
    </form>
  );
}
