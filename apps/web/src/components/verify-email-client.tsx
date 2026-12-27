'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { sanitizeReturnUrl } from '@/lib/auth-helpers';

interface VerifyEmailClientProps {
  readonly token: string | null;
  readonly returnTo: string;
}

type VerificationState =
  | { readonly status: 'loading' }
  | { readonly status: 'verified' }
  | { readonly status: 'invalid'; readonly message: string };

const inFlightVerifications = new Map<string, Promise<VerificationState>>();

async function verifyTokenOnce(token: string): Promise<VerificationState> {
  const existing = inFlightVerifications.get(token);
  if (existing) {
    return existing;
  }

  const requestPromise = (async (): Promise<VerificationState> => {
    try {
      const response = await fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`, {
        method: 'GET',
        headers: { accept: 'application/json' },
        credentials: 'include',
        cache: 'no-store',
      });

      if (!response.ok) {
        return {
          status: 'invalid',
          message:
            'Link inválido ou já utilizado. Nenhuma nova conta foi criada. Se necessário, solicite um novo link na sua conta ou faça login.',
        };
      }

      return { status: 'verified' };
    } catch {
      return {
        status: 'invalid',
        message: 'Não foi possível validar este link agora. Tente novamente mais tarde.',
      };
    }
  })();

  inFlightVerifications.set(token, requestPromise);
  return requestPromise;
}

export function VerifyEmailClient({ token, returnTo }: VerifyEmailClientProps) {
  const safeReturnTo = sanitizeReturnUrl(returnTo, '/conta');
  const [state, setState] = useState<VerificationState>(() =>
    token
      ? { status: 'loading' }
      : {
          status: 'invalid',
          message: 'Link inválido ou incompleto. Nenhum token de confirmação foi informado.',
        },
  );

  useEffect(() => {
    if (!token) {
      return;
    }
    let active = true;
    void verifyTokenOnce(token).then((result) => {
      if (active) {
        setState(result);
      }
    });
    return () => {
      active = false;
    };
  }, [token]);

  if (state.status === 'loading') {
    return (
      <div role="status" aria-live="polite" className="border border-[#D9D9D9] bg-[#F2F2F2] p-5">
        <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
          VERIFICANDO LINK
        </p>
        <p className="mt-2 text-base text-[#000000]">
          Validando seu endereço de e-mail com o servidor da Orbyze...
        </p>
      </div>
    );
  }

  if (state.status === 'verified') {
    return (
      <div role="status" aria-live="polite" className="space-y-6">
        <div className="border-2 border-[#000000] bg-[#F2F2F2] p-5">
          <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
            CONFIRMAÇÃO CONCLUÍDA
          </p>
          <h2 className="mt-2 text-xl font-bold text-[#000000]">E-mail confirmado com sucesso</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#595959]">
            Sua conta está confirmada. Agora você pode gerenciar seu perfil e participar das áreas
            autenticadas da Orbyze.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href={safeReturnTo}
            className="flex min-h-[44px] flex-1 items-center justify-center bg-[#000000] px-5 py-3 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
          >
            Ir para minha conta
          </Link>
          <Link
            href="/"
            className="flex min-h-[44px] flex-1 items-center justify-center border border-[#000000] bg-[#FFFFFF] px-5 py-3 text-sm font-bold text-[#000000] hover:bg-[#F2F2F2]"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div role="alert" aria-live="assertive" className="space-y-6">
      <div className="border-2 border-[#000000] bg-[#F2F2F2] p-5">
        <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#000000]">
          LINK INVÁLIDO OU JÁ UTILIZADO
        </p>
        <h2 className="mt-2 text-xl font-bold text-[#000000]">Link inválido ou já utilizado</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#595959]">{state.message}</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href="/entrar"
          className="flex min-h-[44px] flex-1 items-center justify-center bg-[#000000] px-5 py-3 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
        >
          Ir para entrada
        </Link>
        <Link
          href="/conta"
          className="flex min-h-[44px] flex-1 items-center justify-center border border-[#000000] bg-[#FFFFFF] px-5 py-3 text-sm font-bold text-[#000000] hover:bg-[#F2F2F2]"
        >
          Acessar minha conta
        </Link>
      </div>
    </div>
  );
}
