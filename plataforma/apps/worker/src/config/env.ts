import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

function parseDotEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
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

const workerEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    REDIS_URL: z
      .string()
      .min(1)
      .refine((value) => /^rediss?:\/\//i.test(value), {
        message: 'URL Redis inválida',
      }),
    REDIS_KEY_PREFIX: z.string().min(1).default('orbyze:dev'),
    AI_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000'),
    API_INTERNAL_URL: z.string().url().default('http://127.0.0.1:3001'),
    WORKER_INTERNAL_SECRET: z
      .string()
      .min(32)
      .default('orbyze_dev_worker_secret_change_this_32_chars'),
    FEED_SERVICE_TOKEN: z
      .string()
      .min(32)
      .default('orbyze_dev_feed_service_token_change_this_32_chars'),
    RADAR_SCHEDULER_INTERVAL_MS: z.coerce.number().int().min(1000).max(3600000).default(60000),
    WORKER_REDIS_RETRY_DELAY_MS: z.coerce.number().int().min(50).max(30000).default(500),
    WORKER_REDIS_MAX_RETRIES: z.coerce.number().int().min(1).max(60).default(10),
    WORKER_SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(5000),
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
    if (
      data.NODE_ENV === 'production' &&
      data.FEED_SERVICE_TOKEN === 'orbyze_dev_feed_service_token_change_this_32_chars'
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['FEED_SERVICE_TOKEN'],
        message: 'Token do serviço de feeds obrigatório em produção.',
      });
    }
  });

export type WorkerEnv = z.infer<typeof workerEnvSchema>;

export class WorkerEnvValidationError extends Error {
  readonly invalidKeys: string[];

  constructor(invalidKeys: string[]) {
    super(
      `Configuração inválida ou ausente no processo worker: ${invalidKeys.join(', ')}. Consulte .env.example (nenhum valor é exposto).`,
    );
    this.name = 'WorkerEnvValidationError';
    this.invalidKeys = invalidKeys;
  }
}

export function loadWorkerEnv(
  rawEnv: Record<string, string | undefined> = process.env,
  options: { loadDotEnv?: boolean } = {},
): WorkerEnv {
  let merged: Record<string, string | undefined> = { ...rawEnv };
  if ((options.loadDotEnv ?? true) && rawEnv.ORBYZE_LOAD_ENV_FILE !== 'false') {
    const candidates = [
      path.resolve(process.cwd(), '.env'),
      path.resolve(process.cwd(), '..', '..', '.env'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        merged = { ...parseDotEnvFile(candidate), ...rawEnv };
        break;
      }
    }
  }

  const normalized = {
    NODE_ENV: merged.NODE_ENV?.trim() || undefined,
    REDIS_URL: merged.REDIS_URL?.trim() || undefined,
    REDIS_KEY_PREFIX: merged.REDIS_KEY_PREFIX?.trim() || undefined,
    AI_SERVICE_URL: merged.AI_SERVICE_URL?.trim() || undefined,
    API_INTERNAL_URL: merged.API_INTERNAL_URL?.trim() || undefined,
    WORKER_INTERNAL_SECRET: merged.WORKER_INTERNAL_SECRET?.trim() || undefined,
    FEED_SERVICE_TOKEN: merged.FEED_SERVICE_TOKEN?.trim() || undefined,
    RADAR_SCHEDULER_INTERVAL_MS: merged.RADAR_SCHEDULER_INTERVAL_MS?.trim() || undefined,
    WORKER_REDIS_RETRY_DELAY_MS: merged.WORKER_REDIS_RETRY_DELAY_MS?.trim() || undefined,
    WORKER_REDIS_MAX_RETRIES: merged.WORKER_REDIS_MAX_RETRIES?.trim() || undefined,
    WORKER_SHUTDOWN_TIMEOUT_MS: merged.WORKER_SHUTDOWN_TIMEOUT_MS?.trim() || undefined,
  };

  const parsed = workerEnvSchema.safeParse(normalized);
  if (!parsed.success) {
    const keys = [
      ...new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? 'CONFIG'))),
    ];
    throw new WorkerEnvValidationError(keys);
  }

  return parsed.data;
}
