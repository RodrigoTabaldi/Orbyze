import { createBaseConfig } from '@orbyze/config/eslint/base';

export default createBaseConfig({
  ignores: ['jest.config.cjs', 'jest.db.config.cjs'],
  restrictedImports: [
    {
      group: ['@orbyze/web', '@orbyze/web/*', '@orbyze/worker', '@orbyze/worker/*'],
      message: 'apps/api não pode importar código de apps/web nem de apps/worker.',
    },
  ],
});
