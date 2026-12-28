import { runCommand } from './lib/exec.mjs';

async function main() {
  await runCommand('node', ['ops/scripts/db-prisma.mjs', 'generate'], {
    label: 'Geração do Prisma Client antes do build',
  });
  await runCommand('pnpm', ['exec', 'turbo', 'run', 'build'], {
    label: 'Compilação de produção TypeScript/Next.js (Turborepo)',
  });
  await runCommand('node', ['ops/scripts/build-python.mjs'], {
    label: 'Validação de imports Python (FastAPI)',
  });
}

main().catch((error) => {
  console.error(`\n[build] Falha na compilação: ${error.message}`);
  process.exit(1);
});
