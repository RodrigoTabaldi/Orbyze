import path from 'node:path';
import { REPO_ROOT, runCommand } from './lib/exec.mjs';

const AI_DIR = path.join(REPO_ROOT, 'plataforma', 'services', 'ai');

async function main() {
  await runCommand(
    'uv',
    [
      'run',
      '--frozen',
      'python',
      '-c',
      'from app.factory import create_app; from app.main import app; assert app is not None and create_app() is not None; print("Orbyze AI imports validados com sucesso.")',
    ],
    {
      cwd: AI_DIR,
      label: 'Python: validando imports e fábrica FastAPI',
    },
  );
}

main().catch((error) => {
  console.error(`[build:python] ${error.message}`);
  process.exit(1);
});
