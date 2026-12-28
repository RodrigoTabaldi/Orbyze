import { createBaseConfig } from '@orbyze/config/eslint/base';

export default createBaseConfig({
  restrictedImports: [
    {
      group: ['@orbyze/web', '@orbyze/web/*', '@orbyze/api', '@orbyze/api/*'],
      message: 'apps/worker não pode importar código de apps/web nem de apps/api.',
    },
  ],
});
