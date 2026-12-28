'use client';

import type { CurrentUserProfile } from '@orbyze/contracts';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ROLE_LABELS_PT } from '@/lib/auth-helpers';

const DISPLAY_NAME_DRAFT_KEY = 'orbyze:draft:profile-display-name';

interface AccountPanelProps {
  readonly initialProfile: CurrentUserProfile;
}

export function AccountPanel({ initialProfile }: AccountPanelProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState<CurrentUserProfile>(initialProfile);
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Restaura apenas o rascunho local permitido (displayName) se houve expiração de sessão anterior.
  useEffect(() => {
    try {
      const savedDraft = window.sessionStorage.getItem(DISPLAY_NAME_DRAFT_KEY);
      if (savedDraft && savedDraft.trim().length > 0 && savedDraft !== initialProfile.displayName) {
        setDisplayName(savedDraft);
      }
    } catch {
      // Ignora indisponibilidade de sessionStorage.
    }
  }, [initialProfile.displayName]);

  function handleDisplayNameChange(value: string) {
    setDisplayName(value);
    try {
      window.sessionStorage.setItem(DISPLAY_NAME_DRAFT_KEY, value);
    } catch {
      // Ignora indisponibilidade de sessionStorage.
    }
  }

  async function handleSaveDisplayName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(null);
    setStatusMessage(null);
    setSessionExpired(false);

    const normalized = displayName.trim().replace(/\s+/g, ' ');
    if (normalized.length < 2 || normalized.length > 80) {
      setFieldError('Informe um nome de exibição entre 2 e 80 caracteres.');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ displayName: normalized }),
      });

      if (response.status === 401) {
        // Mantém somente o rascunho local seguro e oferece autenticar novamente antes de reenviar.
        setSessionExpired(true);
        try {
          window.sessionStorage.setItem(DISPLAY_NAME_DRAFT_KEY, normalized);
        } catch {
          // Ignora indisponibilidade de sessionStorage.
        }
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | CurrentUserProfile
        | { message?: string; details?: Array<{ field: string; message: string }> }
        | null;

      if (!response.ok) {
        const errorObj = payload as {
          message?: string;
          details?: Array<{ field: string; message: string }>;
        } | null;
        setFieldError(
          errorObj?.details?.[0]?.message ??
            errorObj?.message ??
            'Não foi possível salvar o nome de exibição.',
        );
        return;
      }

      const updated = payload as CurrentUserProfile;
      setProfile(updated);
      setDisplayName(updated.displayName);
      setStatusMessage('Nome de exibição atualizado com sucesso.');
      try {
        queryClient.clear();
        window.sessionStorage.clear();
      } catch {
        // Ignora indisponibilidade de sessionStorage.
      }
      router.refresh();
    } catch {
      setFieldError('Falha de conexão ao atualizar seu perfil. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const response = await fetch('/api/auth/sign-out', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        setStatusMessage('Não foi possível sair da conta. Tente novamente.');
        return;
      }
      try {
        queryClient.clear();
        window.sessionStorage.clear();
      } catch {
        // Ignora indisponibilidade de sessionStorage.
      }
      router.push('/entrar');
      router.refresh();
    } catch {
      setStatusMessage('Falha de conexão ao sair da conta. Tente novamente.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="border border-[#D9D9D9] bg-[#F2F2F2] p-5">
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
              NOME ATUAL
            </dt>
            <dd
              data-testid="account-display-name"
              className="mt-1 text-base font-bold text-[#000000]"
            >
              {profile.displayName}
            </dd>
          </div>

          <div>
            <dt className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
              E-MAIL
            </dt>
            <dd className="font-mono-label mt-1 text-sm text-[#000000]">{profile.emailMasked}</dd>
          </div>

          <div>
            <dt className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
              PAPÉIS ATIVOS
            </dt>
            <dd data-testid="account-roles" className="mt-1 flex flex-wrap gap-2">
              {profile.roles.map((role) => (
                <span
                  key={role}
                  className="font-mono-label border border-[#000000] bg-[#FFFFFF] px-2 py-0.5 text-xs font-medium text-[#000000]"
                >
                  {ROLE_LABELS_PT[role]} ({role})
                </span>
              ))}
            </dd>
          </div>

          <div>
            <dt className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
              VERIFICAÇÃO DE E-MAIL
            </dt>
            <dd
              data-testid="account-email-status"
              className="mt-1 text-sm font-bold text-[#000000]"
            >
              {profile.emailVerified ? 'Confirmado' : 'Pendente de confirmação'}
            </dd>
          </div>
        </dl>

        {!profile.emailVerified ? (
          <p className="mt-4 border-t border-[#D9D9D9] pt-3 text-xs leading-relaxed text-[#595959]">
            Você pode ler e praticar enquanto aguarda. Confirme seu e-mail pelo link enviado para
            comentar no Hub ou utilizar funções administrativas.
          </p>
        ) : null}
      </div>

      {sessionExpired ? (
        <div
          role="alert"
          className="border-2 border-[#000000] bg-[#F2F2F2] p-4 text-sm text-[#000000]"
        >
          <p className="font-bold">Sua sessão expirou antes do envio</p>
          <p className="mt-1 text-[#595959]">
            Mantivemos apenas o rascunho local do seu nome de exibição. Entre novamente para
            concluir a atualização.
          </p>
          <Link
            href="/entrar?returnTo=%2Fconta&motivo=sessao-expirada"
            className="mt-3 inline-flex min-h-[44px] items-center bg-[#000000] px-4 py-2 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
          >
            Autenticar novamente
          </Link>
        </div>
      ) : null}

      <form onSubmit={handleSaveDisplayName} noValidate className="space-y-4">
        <div>
          <label htmlFor="profile-display-name" className="block text-sm font-bold text-[#000000]">
            Alterar nome de exibição
          </label>
          <input
            id="profile-display-name"
            name="displayName"
            type="text"
            required
            value={displayName}
            onChange={(e) => handleDisplayNameChange(e.target.value)}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? 'profile-display-name-error' : undefined}
            className="mt-2 block min-h-[44px] w-full border border-[#000000] bg-[#FFFFFF] px-3 py-2 text-base text-[#000000] focus:outline-2 focus:outline-offset-2 focus:outline-[#000000]"
          />
          {fieldError ? (
            <p
              id="profile-display-name-error"
              role="alert"
              className="mt-1.5 text-sm font-medium text-[#000000]"
            >
              Erro: {fieldError}
            </p>
          ) : null}
        </div>

        {statusMessage ? (
          <p
            role="status"
            aria-live="polite"
            className="border border-[#000000] bg-[#F2F2F2] p-3 text-sm font-medium text-[#000000]"
          >
            {statusMessage}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] flex-1 cursor-pointer bg-[#000000] px-5 py-3 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Salvando...' : 'Salvar nome'}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="min-h-[44px] cursor-pointer border border-[#000000] bg-[#FFFFFF] px-5 py-3 text-sm font-bold text-[#000000] transition-colors hover:bg-[#F2F2F2] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingOut ? 'Saindo...' : 'Sair da conta'}
          </button>
        </div>
      </form>
    </div>
  );
}
