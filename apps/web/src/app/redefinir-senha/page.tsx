import { AuthShell } from '@/components/auth-shell';
import { ResetPasswordForm } from '@/components/reset-password-form';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function RedefinirSenhaPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const token =
    typeof params.token === 'string' && params.token.trim() ? params.token.trim() : null;

  return (
    <AuthShell
      eyebrow="ORBYZE / NOVA SENHA"
      title="Definir nova senha"
      description="Escolha uma nova senha para sua conta. O link só pode ser utilizado uma única vez."
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
