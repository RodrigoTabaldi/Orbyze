import { runCommand } from './lib/exec.mjs';

const passthroughArgs = process.argv.slice(2);
const normalizedArgs = passthroughArgs[0] === '--' ? passthroughArgs.slice(1) : passthroughArgs;

await runCommand(
  'pnpm',
  [
    '--filter',
    '@orbyze/api',
    'exec',
    'tsx',
    'src/modules/identity/cli/create-first-admin.ts',
    ...normalizedArgs,
  ],
  {
    label: 'Bootstrap seguro do primeiro administrador (sem senha padrão)',
  },
);
