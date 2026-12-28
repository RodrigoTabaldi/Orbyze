import Link from 'next/link';
import type { CurrentUserProfile } from '@orbyze/contracts';
import { AppShell } from '@/components/orbyze/AppShell';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';

export function AdminAccessGate({
  profile,
  returnTo = '/admin/conteudos',
}: {
  profile: CurrentUserProfile | null;
  returnTo?: string;
}) {
  return (
    <AppShell sectionTitle="Painel Editorial" currentProfile={profile}>
      <div className="mx-auto max-w-xl py-8">
        <Card className="space-y-4 p-6">
          <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
            ORBYZE / PAINEL EDITORIAL
          </p>
          <h1 className="text-2xl font-bold text-[#000000]">
            {profile ? 'Acesso restrito à equipe editorial' : 'Entre para acessar o painel'}
          </h1>

          {!profile ? (
            <>
              <p className="text-sm text-[#242424]">
                O painel editorial exige uma conta autenticada com papel de editor e e-mail
                confirmado.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href={`/entrar?returnTo=${encodeURIComponent(returnTo)}`}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#000000] px-6 py-2.5 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
                >
                  Entrar na conta
                </Link>
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#000000] px-6 py-2.5 text-sm font-bold text-[#000000] hover:bg-[#F2F2F2]"
                >
                  Voltar ao início
                </Link>
              </div>
            </>
          ) : !profile.emailVerified ? (
            <>
              <Alert tone="warning" title="Confirme seu e-mail">
                Sua conta ({profile.displayName}) ainda não confirmou o endereço de e-mail. Confirme
                seu e-mail antes de editar ou publicar conteúdos.
              </Alert>
              <Link
                href="/conta"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#000000] px-6 py-2.5 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
              >
                Ir para Minha conta
              </Link>
            </>
          ) : (
            <>
              <Alert tone="error" title="Permissão insuficiente (403)">
                A conta <strong>{profile.displayName}</strong> não possui o papel{' '}
                <code>editor</code> necessário para acessar o painel editorial.
              </Alert>
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#000000] px-6 py-2.5 text-sm font-bold text-[#000000] hover:bg-[#F2F2F2]"
              >
                Voltar à página inicial
              </Link>
            </>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
