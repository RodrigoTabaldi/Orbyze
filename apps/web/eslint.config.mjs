import { createBaseConfig } from '@orbyze/config/eslint/base';

export default createBaseConfig({
  ignores: ['next-env.d.ts', '.next/**', '.next-*/**', 'playwright-report/**', 'test-results/**'],
  restrictedImports: [
    {
      name: '@orbyze/contracts/queues',
      message: 'apps/web só pode importar o cliente público de @orbyze/contracts.',
    },
    {
      group: ['@orbyze/api', '@orbyze/api/*', '@orbyze/worker', '@orbyze/worker/*'],
      message: 'apps/web não pode importar código de apps/api ou apps/worker.',
    },
  ],
});
