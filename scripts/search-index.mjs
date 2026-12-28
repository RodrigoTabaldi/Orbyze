import { getMergedLocalEnv } from './lib/env-loader.mjs';
import { runCommand } from './lib/exec.mjs';

const DEFAULT_DEV_DB_URL = 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev';
const DEFAULT_DEV_REDIS_URL = 'redis://127.0.0.1:6379/0';

const mode = process.argv[2] === 'verify' ? 'search-verify' : 'search-rebuild';
const merged = getMergedLocalEnv();
const env = {
  ...merged,
  DATABASE_URL: merged.DATABASE_URL?.trim() || DEFAULT_DEV_DB_URL,
  REDIS_URL: merged.REDIS_URL?.trim() || DEFAULT_DEV_REDIS_URL,
};

runCommand(
  'pnpm',
  ['--filter', '@orbyze/api', 'exec', 'tsx', 'src/modules/editorial/cli/editorial-cli.ts', mode],
  {
    env,
    label:
      mode === 'search-verify'
        ? 'Verificação de consistência do índice de busca unificada'
        : 'Reconstrução do índice de busca unificada',
  },
).catch((error) => {
  console.error(`[${mode}] FALHA: ${error.message}`);
  process.exit(1);
});
