import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Shared ESLint flat config for TypeScript packages and Node services.
 * @param {{ ignores?: string[]; restrictedImports?: Array<{ name?: string; group?: string[]; message: string }> }} [options]
 */
export function createBaseConfig(options = {}) {
  const { ignores = [], restrictedImports = [] } = options;

  const restrictedPatterns = restrictedImports.filter((entry) => Array.isArray(entry.group));
  const restrictedPaths = restrictedImports.filter((entry) => typeof entry.name === 'string');

  return tseslint.config(
    {
      ignores: ['dist/**', '.next/**', 'coverage/**', 'node_modules/**', ...ignores],
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
      languageOptions: {
        globals: {
          ...globals.node,
        },
      },
      rules: {
        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
        ],
        ...(restrictedImports.length > 0
          ? {
              'no-restricted-imports': [
                'error',
                {
                  paths: restrictedPaths,
                  patterns: restrictedPatterns,
                },
              ],
            }
          : {}),
      },
    },
    eslintConfigPrettier,
  );
}
