import path from 'node:path';
import { REPO_ROOT, runCommand } from './lib/exec.mjs';

const AI_DIR = path.join(REPO_ROOT, 'plataforma', 'services', 'ai');

async function main() {
  await runCommand('uv', ['run', '--frozen', 'ruff', 'check', 'app', 'tests'], {
    cwd: AI_DIR,
    label: 'Python: lint (ruff check)',
  });

  await runCommand('uv', ['run', '--frozen', 'ruff', 'format', '--check', 'app', 'tests'], {
    cwd: AI_DIR,
    label: 'Python: formatação (ruff format --check)',
  });

  await runCommand('uv', ['run', '--frozen', 'mypy', 'app', 'tests'], {
    cwd: AI_DIR,
    label: 'Python: tipos (mypy)',
  });

  await runCommand('uv', ['run', '--frozen', 'pytest'], {
    cwd: AI_DIR,
    label: 'Python: testes (pytest)',
  });
}

main().catch((error) => {
  console.error(`[check:python] ${error.message}`);
  process.exit(1);
});
