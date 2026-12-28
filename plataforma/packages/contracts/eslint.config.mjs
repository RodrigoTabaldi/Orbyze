import { createBaseConfig } from '@orbyze/config/eslint/base';

export default createBaseConfig({
  restrictedImports: [
    {
      group: [
        '@orbyze/web',
        '@orbyze/web/*',
        '@orbyze/api',
        '@orbyze/api/*',
        '@orbyze/worker',
        '@orbyze/worker/*',
      ],
      message: 'packages/contracts não pode depender de aplicações em apps/*.',
    },
  ],
});
