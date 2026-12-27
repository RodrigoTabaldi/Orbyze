import { z } from 'zod';

const webEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://127.0.0.1:3000'),
  NEXT_PUBLIC_API_URL: z.string().url().optional(),
  API_INTERNAL_URL: z.string().url().default('http://127.0.0.1:3001'),
  ORBYZE_SHOW_DEV_DIAGNOSTICS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

export class WebEnvValidationError extends Error {
  readonly invalidKeys: string[];

  constructor(invalidKeys: string[]) {
    super(
      `Configuração inválida ou ausente no processo web: ${invalidKeys.join(', ')}. Verifique .env.example (nenhum valor é exibido por segurança).`,
    );
    this.name = 'WebEnvValidationError';
    this.invalidKeys = invalidKeys;
  }
}

export function loadWebEnv(rawEnv: Record<string, string | undefined> = process.env): WebEnv {
  const input = {
    NEXT_PUBLIC_APP_URL: rawEnv.NEXT_PUBLIC_APP_URL?.trim() || undefined,
    NEXT_PUBLIC_API_URL: rawEnv.NEXT_PUBLIC_API_URL?.trim() || undefined,
    API_INTERNAL_URL: rawEnv.API_INTERNAL_URL?.trim() || undefined,
    ORBYZE_SHOW_DEV_DIAGNOSTICS: rawEnv.ORBYZE_SHOW_DEV_DIAGNOSTICS?.trim() || undefined,
  };

  const parsed = webEnvSchema.safeParse(input);
  if (!parsed.success) {
    const keys = [
      ...new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? 'CONFIG'))),
    ];
    throw new WebEnvValidationError(keys);
  }

  return parsed.data;
}
