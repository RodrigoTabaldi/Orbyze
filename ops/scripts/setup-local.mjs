import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, runCommand } from './lib/exec.mjs';

const AI_DIR = path.join(REPO_ROOT, 'plataforma', 'services', 'ai');
const UV_LOCK = path.join(AI_DIR, 'uv.lock');

async function main() {
  if (!fs.existsSync(UV_LOCK)) {
    throw new Error(
      `Arquivo ${path.relative(REPO_ROOT, UV_LOCK)} não encontrado. Gere e versione uv.lock antes de executar setup:local.`,
    );
  }

  await runCommand('uv', ['sync', '--frozen'], {
    cwd: AI_DIR,
    label: 'Instalando dependências Python a partir de plataforma/services/ai/uv.lock',
  });
}

main().catch((error) => {
  console.error(`[setup:local] ${error.message}`);
  process.exit(1);
});
