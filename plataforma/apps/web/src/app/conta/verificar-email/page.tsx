import { AuthShell } from '@/components/auth-shell';
import { VerifyEmailClient } from '@/components/verify-email-client';
import { sanitizeReturnUrl } from '@/lib/auth-helpers';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function VerificarEmailPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const token =
    typeof params.token === 'string' && params.token.trim() ? params.token.trim() : null;
  const rawReturnTo = typeof params.returnTo === 'string' ? params.returnTo : '/conta';
  const safeReturnTo = sanitizeReturnUrl(rawReturnTo, '/conta');

  return (
    <AuthShell
      eyebrow="ORBYZE / VERIFICAÇÃO"
      title="Confirmação de endereço de e-mail"
      description="Cada link de confirmação funciona uma única vez e tem validade limitada."
    >
      <VerifyEmailClient token={token} returnTo={safeReturnTo} />
    </AuthShell>
  );
}
