import { runCommand } from './lib/exec.mjs';

async function main() {
  await runCommand('node', ['ops/scripts/check-boundaries.mjs'], {
    label: 'Fronteiras do monorepo (repositório)',
  });
  await runCommand('node', ['ops/scripts/test-boundaries.mjs'], {
    label: 'Fronteiras do monorepo (teste isolado de regressão)',
  });
  await runCommand('node', ['ops/scripts/test-cleanup-guard.mjs'], {
    label: 'Trava de segurança da limpeza de bancos e filas de teste',
  });
  await runCommand('node', ['ops/scripts/check-contracts-drift.mjs'], {
    label: 'Sincronização entre OpenAPI e cliente @orbyze/contracts',
  });
  await runCommand('pnpm', ['exec', 'prettier', '--check', '.'], {
    label: 'Formatação TypeScript/JSON/Markdown (Prettier)',
  });
  await runCommand('pnpm', ['run', 'lint'], {
    label: 'Lint TypeScript (Turborepo)',
  });
  await runCommand('pnpm', ['run', 'typecheck'], {
    label: 'Verificação de tipos TypeScript (Turborepo)',
  });
  await runCommand('pnpm', ['run', 'test'], {
    label: 'Testes TypeScript (Turborepo)',
  });
  await runCommand('pnpm', ['run', 'worker:check'], {
    label: 'Diagnóstico do Worker BullMQ',
  });
  await runCommand('node', ['ops/scripts/check-python.mjs'], {
    label: 'Qualidade e testes Python (Ruff, Mypy, Pytest)',
  });
}

main().catch((error) => {
  console.error(`\n[check] Falha na validação: ${error.message}`);
  process.exit(1);
});
