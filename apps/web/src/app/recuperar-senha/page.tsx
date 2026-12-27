import { AuthShell } from '@/components/auth-shell';
import { ForgotPasswordForm } from '@/components/forgot-password-form';

export default function RecuperarSenhaPage() {
  return (
    <AuthShell
      eyebrow="ORBYZE / RECUPERAÇÃO"
      title="Recuperar acesso"
      description="Informe seu e-mail para receber um link temporário de uso único. Após a redefinição, sessões anteriores serão encerradas."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
