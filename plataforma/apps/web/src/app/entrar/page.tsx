import { AuthShell } from '@/components/auth-shell';
import { LoginForm } from '@/components/login-form';
import { sanitizeReturnUrl } from '@/lib/auth-helpers';
import { getServerPublicAuthConfig } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EntrarPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawReturnTo = typeof params.returnTo === 'string' ? params.returnTo : '/conta';
  const safeReturnTo = sanitizeReturnUrl(rawReturnTo, '/conta');
  const sessionExpiredNotice = params.motivo === 'sessao-expirada';
  const authConfig = await getServerPublicAuthConfig();

  return (
    <AuthShell
      eyebrow="ORBYZE / ACESSO"
      title="Entrar na sua conta"
      description="Retome guias salvos, histórico de prática e participação na comunidade em qualquer dispositivo."
    >
      <LoginForm
        returnTo={safeReturnTo}
        googleEnabled={authConfig.googleEnabled}
        sessionExpiredNotice={sessionExpiredNotice}
      />
    </AuthShell>
  );
}
