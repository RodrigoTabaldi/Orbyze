import Link from 'next/link';
import { AccountPanel } from '@/components/account-panel';
import { AuthShell } from '@/components/auth-shell';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export default async function ContaPage() {
  const profile = await getServerCurrentProfile();

  if (!profile) {
    return (
      <AuthShell
        eyebrow="ORBYZE / MINHA CONTA"
        title="Entre para gerenciar sua conta"
        description="A leitura e os exercícios funcionam sem cadastro. Entre para alterar seu nome de exibição e consultar suas permissões."
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/entrar?returnTo=%2Fconta"
            className="flex min-h-[44px] flex-1 items-center justify-center bg-[#000000] px-5 py-3 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
          >
            Entrar
          </Link>
          <Link
            href="/cadastro?returnTo=%2Fconta"
            className="flex min-h-[44px] flex-1 items-center justify-center border border-[#000000] bg-[#FFFFFF] px-5 py-3 text-sm font-bold text-[#000000] hover:bg-[#F2F2F2]"
          >
            Criar conta gratuita
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="ORBYZE / MINHA CONTA"
      title={`Olá, ${profile.displayName}`}
      description="Gerencie seu nome de exibição, verifique o estado do seu e-mail e encerre sua sessão quando desejar."
    >
      <AccountPanel initialProfile={profile} />
    </AuthShell>
  );
}
