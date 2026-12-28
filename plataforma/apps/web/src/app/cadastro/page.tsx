import { AuthShell } from '@/components/auth-shell';
import { SignupForm } from '@/components/signup-form';
import { sanitizeReturnUrl } from '@/lib/auth-helpers';
import { getServerPublicAuthConfig } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CadastroPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawReturnTo = typeof params.returnTo === 'string' ? params.returnTo : '/conta';
  const safeReturnTo = sanitizeReturnUrl(rawReturnTo, '/conta');
  const authConfig = await getServerPublicAuthConfig();

  return (
    <AuthShell
      eyebrow="ORBYZE / NOVA CONTA"
      title="Criar conta gratuita"
      description="Salve guias, acompanhe seu progresso entre dispositivos e participe das conversas moderadas."
    >
      <SignupForm
        returnTo={safeReturnTo}
        resendCooldownSeconds={authConfig.verificationResendCooldownSeconds}
      />
    </AuthShell>
  );
}
