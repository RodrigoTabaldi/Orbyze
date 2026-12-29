import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const DEV_FALLBACK_AUTH_SECRET = 'orbyze_dev_only_secret_change_in_production_minimum_32_chars';

function parseDotEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const result: Record<string, string> = {};
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const separator = line.indexOf('=');
    if (separator <= 0) {
      continue;
    }
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function resolveMergedEnv(
  rawEnv: Record<string, string | undefined>,
  loadDotEnv: boolean,
): Record<string, string | undefined> {
  if (!loadDotEnv || rawEnv.ORBYZE_LOAD_ENV_FILE === 'false') {
    return { ...rawEnv };
  }

  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '..', '..', '.env'),
  ];

  let fileValues: Record<string, string> = {};
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      fileValues = parseDotEnvFile(candidate);
      break;
    }
  }

  return {
    ...fileValues,
    ...rawEnv,
  };
}

const booleanString = (defaultVal: 'true' | 'false' = 'false') =>
  z
    .enum(['true', 'false'])
    .default(defaultVal)
    .transform((value) => value === 'true');

const apiEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    METRICS_TIME_ZONE: z
      .string()
      .default('America/Cuiaba')
      .refine((zone) => {
        try {
          new Intl.DateTimeFormat('en', { timeZone: zone });
          return true;
        } catch {
          return false;
        }
      }, 'Fuso horário inválido'),
    API_HOST: z.string().min(1).default('127.0.0.1'),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    DATABASE_URL: z
      .string()
      .min(1)
      .refine((value) => /^postgres(ql)?:\/\//i.test(value), {
        message: 'URL PostgreSQL inválida',
      }),
    DATABASE_MIGRATION_URL: z
      .string()
      .refine((value) => /^postgres(ql)?:\/\//i.test(value), {
        message: 'URL PostgreSQL inválida',
      })
      .optional(),
    DATABASE_READ_URL: z
      .string()
      .refine((value) => /^postgres(ql)?:\/\//i.test(value), {
        message: 'URL PostgreSQL inválida',
      })
      .optional(),
    DATABASE_AI_URL: z
      .string()
      .refine((value) => /^postgres(ql)?:\/\//i.test(value), {
        message: 'URL PostgreSQL inválida',
      })
      .optional(),
    PRISMA_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(200).default(25),
    PRISMA_POOL_TIMEOUT_SECONDS: z.coerce.number().int().min(1).max(120).default(15),
    REDIS_URL: z
      .string()
      .min(1)
      .refine((value) => /^rediss?:\/\//i.test(value), {
        message: 'URL Redis inválida',
      }),
    REDIS_KEY_PREFIX: z.string().min(1).default('orbyze:dev'),
    CACHE_ENABLED: booleanString('true'),
    CACHE_TTL_SECONDS: z.coerce.number().int().min(1).max(3600).default(60),
    HEALTH_CHECK_TIMEOUT_MS: z.coerce.number().int().min(100).max(2000).default(2000),
    AI_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000'),
    SMTP_HOST: z.string().min(1).default('127.0.0.1'),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
    SMTP_FROM: z.string().min(3).default('Orbyze <nao-responda@orbyze.local>'),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASSWORD: z.string().min(1).optional(),
    SMTP_SECURE: booleanString('false'),
    AUTH_SECRET: z.string().min(32).optional(),
    APP_PUBLIC_URL: z.string().url().default('http://127.0.0.1:3000'),
    AUTH_BASE_URL: z.string().url().default('http://127.0.0.1:3001'),
    AUTH_TRUSTED_ORIGINS: z
      .string()
      .default('http://127.0.0.1:3000,http://localhost:3000,http://127.0.0.1:3001')
      .transform((raw) =>
        raw
          .split(',')
          .map((item) => item.trim().replace(/\/+$/, ''))
          .filter((item) => item.length > 0),
      ),
    AUTH_VERIFICATION_TOKEN_TTL_SECONDS: z.coerce.number().int().min(1).max(86400).default(3600),
    AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(0).max(3600).default(60),
    AUTH_RESET_TOKEN_TTL_SECONDS: z.coerce.number().int().min(1).max(86400).default(1800),
    AUTH_RATE_LIMIT_ENABLED: booleanString('true'),
    AUTH_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).max(3600).default(60),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10000).default(120),
    COMMENT_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(5000).default(30),
    AUTH_GOOGLE_ENABLED: booleanString('false'),
    AUTH_GOOGLE_CLIENT_ID: z.string().optional(),
    AUTH_GOOGLE_CLIENT_SECRET: z.string().optional(),
    AI_PROVIDER_ENABLED: booleanString('false'),
    AI_INTERNAL_SECRET: z.string().min(8).default('orbyze_dev_internal_ai_secret'),
    WORKER_INTERNAL_SECRET: z
      .string()
      .min(32)
      .default('orbyze_dev_worker_secret_change_this_32_chars'),
    TUTOR_DAILY_BUDGET_CENTS: z.coerce.number().int().min(0).max(1000000).default(0),
    TUTOR_CALL_COST_CENTS: z.coerce.number().int().min(1).max(10000).default(1),
    TUTOR_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(8000),
    TUTOR_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(5000).default(60),
    TUTOR_EMBEDDING_MODEL: z.string().min(1).default('local-chunk-v1'),
    VISITOR_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    RADAR_SELECTION_REFRESH_MINUTES: z.coerce.number().int().min(1).max(1440).default(30),
  })
  .superRefine((data, ctx) => {
    if (
      data.NODE_ENV === 'production' &&
      data.WORKER_INTERNAL_SECRET === 'orbyze_dev_worker_secret_change_this_32_chars'
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['WORKER_INTERNAL_SECRET'],
        message: 'Segredo do worker obrigatório em produção.',
      });
    }
    if (Boolean(data.SMTP_USER) !== Boolean(data.SMTP_PASSWORD)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SMTP_USER'],
        message: 'Informe usuário e senha SMTP juntos.',
      });
    }
    if (data.NODE_ENV === 'production' && (!data.SMTP_USER || !data.SMTP_PASSWORD)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SMTP_USER'],
        message: 'Credenciais SMTP obrigatórias em produção.',
      });
    }
    if (
      data.NODE_ENV === 'production' &&
      (!data.AUTH_SECRET || data.AUTH_SECRET === DEV_FALLBACK_AUTH_SECRET)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['AUTH_SECRET'],
        message: 'AUTH_SECRET obrigatório com pelo menos 32 caracteres em produção.',
      });
    }
    if (
      data.NODE_ENV === 'production' &&
      (data.AI_INTERNAL_SECRET === 'orbyze_dev_internal_ai_secret' ||
        data.AI_INTERNAL_SECRET.length < 32)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['AI_INTERNAL_SECRET'],
        message: 'Segredo interno de IA obrigatório com pelo menos 32 caracteres em produção.',
      });
    }
    if (data.AUTH_GOOGLE_ENABLED) {
      if (!data.AUTH_GOOGLE_CLIENT_ID) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AUTH_GOOGLE_CLIENT_ID'],
          message: 'Obrigatório quando AUTH_GOOGLE_ENABLED=true.',
        });
      }
      if (!data.AUTH_GOOGLE_CLIENT_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AUTH_GOOGLE_CLIENT_SECRET'],
          message: 'Obrigatório quando AUTH_GOOGLE_ENABLED=true.',
        });
      }
    }
  })
  .transform((data) => ({
    ...data,
    AUTH_SECRET: data.AUTH_SECRET ?? DEV_FALLBACK_AUTH_SECRET,
  }));

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export class ApiEnvValidationError extends Error {
  readonly invalidKeys: string[];

  constructor(invalidKeys: string[]) {
    super(
      `Configuração inválida ou ausente no processo api: ${invalidKeys.join(', ')}. Consulte .env.example (nenhum valor é exposto).`,
    );
    this.name = 'ApiEnvValidationError';
    this.invalidKeys = invalidKeys;
  }
}

export function loadApiEnv(
  rawEnv: Record<string, string | undefined> = process.env,
  options: { loadDotEnv?: boolean } = {},
): ApiEnv {
  const merged = resolveMergedEnv(rawEnv, options.loadDotEnv ?? true);

  const normalized = {
    NODE_ENV: merged.NODE_ENV?.trim() || undefined,
    METRICS_TIME_ZONE: merged.METRICS_TIME_ZONE?.trim() || undefined,
    API_HOST: merged.API_HOST?.trim() || undefined,
    API_PORT: merged.API_PORT?.trim() || merged.PORT?.trim() || undefined,
    DATABASE_URL: merged.DATABASE_URL?.trim() || undefined,
    DATABASE_MIGRATION_URL: merged.DATABASE_MIGRATION_URL?.trim() || undefined,
    DATABASE_READ_URL: merged.DATABASE_READ_URL?.trim() || undefined,
    DATABASE_AI_URL: merged.DATABASE_AI_URL?.trim() || undefined,
    PRISMA_CONNECTION_LIMIT: merged.PRISMA_CONNECTION_LIMIT?.trim() || undefined,
    PRISMA_POOL_TIMEOUT_SECONDS: merged.PRISMA_POOL_TIMEOUT_SECONDS?.trim() || undefined,
    REDIS_URL: merged.REDIS_URL?.trim() || undefined,
    REDIS_KEY_PREFIX: merged.REDIS_KEY_PREFIX?.trim() || undefined,
    CACHE_ENABLED: merged.CACHE_ENABLED?.trim() || undefined,
    CACHE_TTL_SECONDS: merged.CACHE_TTL_SECONDS?.trim() || undefined,
    HEALTH_CHECK_TIMEOUT_MS: merged.HEALTH_CHECK_TIMEOUT_MS?.trim() || undefined,
    AI_SERVICE_URL: merged.AI_SERVICE_URL?.trim() || undefined,
    SMTP_HOST: merged.SMTP_HOST?.trim() || undefined,
    SMTP_PORT: merged.SMTP_PORT?.trim() || undefined,
    SMTP_FROM: merged.SMTP_FROM?.trim() || undefined,
    SMTP_USER: merged.SMTP_USER?.trim() || undefined,
    SMTP_PASSWORD: merged.SMTP_PASSWORD || undefined,
    SMTP_SECURE: merged.SMTP_SECURE?.trim() || undefined,
    AUTH_SECRET: merged.AUTH_SECRET?.trim() || undefined,
    APP_PUBLIC_URL: merged.APP_PUBLIC_URL?.trim() || undefined,
    AUTH_BASE_URL: merged.AUTH_BASE_URL?.trim() || undefined,
    AUTH_TRUSTED_ORIGINS: merged.AUTH_TRUSTED_ORIGINS?.trim() || undefined,
    AUTH_VERIFICATION_TOKEN_TTL_SECONDS:
      merged.AUTH_VERIFICATION_TOKEN_TTL_SECONDS?.trim() || undefined,
    AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS:
      merged.AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS?.trim() || undefined,
    AUTH_RESET_TOKEN_TTL_SECONDS: merged.AUTH_RESET_TOKEN_TTL_SECONDS?.trim() || undefined,
    AUTH_RATE_LIMIT_ENABLED: merged.AUTH_RATE_LIMIT_ENABLED?.trim() || undefined,
    AUTH_RATE_LIMIT_WINDOW_SECONDS: merged.AUTH_RATE_LIMIT_WINDOW_SECONDS?.trim() || undefined,
    AUTH_RATE_LIMIT_MAX: merged.AUTH_RATE_LIMIT_MAX?.trim() || undefined,
    COMMENT_RATE_LIMIT_PER_MIN: merged.COMMENT_RATE_LIMIT_PER_MIN?.trim() || undefined,
    AUTH_GOOGLE_ENABLED: merged.AUTH_GOOGLE_ENABLED?.trim() || undefined,
    AUTH_GOOGLE_CLIENT_ID: merged.AUTH_GOOGLE_CLIENT_ID?.trim() || undefined,
    AUTH_GOOGLE_CLIENT_SECRET: merged.AUTH_GOOGLE_CLIENT_SECRET?.trim() || undefined,
    AI_PROVIDER_ENABLED: merged.AI_PROVIDER_ENABLED?.trim() || undefined,
    AI_INTERNAL_SECRET: merged.AI_INTERNAL_SECRET?.trim() || undefined,
    WORKER_INTERNAL_SECRET: merged.WORKER_INTERNAL_SECRET?.trim() || undefined,
    TUTOR_DAILY_BUDGET_CENTS: merged.TUTOR_DAILY_BUDGET_CENTS?.trim() || undefined,
    TUTOR_CALL_COST_CENTS: merged.TUTOR_CALL_COST_CENTS?.trim() || undefined,
    TUTOR_TIMEOUT_MS: merged.TUTOR_TIMEOUT_MS?.trim() || undefined,
    TUTOR_RATE_LIMIT_PER_MIN: merged.TUTOR_RATE_LIMIT_PER_MIN?.trim() || undefined,
    TUTOR_EMBEDDING_MODEL: merged.TUTOR_EMBEDDING_MODEL?.trim() || undefined,
    VISITOR_RETENTION_DAYS: merged.VISITOR_RETENTION_DAYS?.trim() || undefined,
  };

  const parsed = apiEnvSchema.safeParse(normalized);
  if (!parsed.success) {
    const keys = [
      ...new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? 'CONFIG'))),
    ];
    throw new ApiEnvValidationError(keys);
  }

  return parsed.data;
}
