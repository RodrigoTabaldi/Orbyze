import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT, runCommand } from './lib/exec.mjs';

export const DEFAULT_OPENAPI_PATH = path.join(
  REPO_ROOT,
  'plataforma',
  'packages',
  'contracts',
  'openapi.json',
);
export const DEFAULT_GENERATED_SCHEMA_PATH = path.join(
  REPO_ROOT,
  'plataforma',
  'packages',
  'contracts',
  'src',
  'generated',
  'api-schema.ts',
);

function parseArgs(argv) {
  let openapiPath = DEFAULT_OPENAPI_PATH;
  let schemaPath = DEFAULT_GENERATED_SCHEMA_PATH;
  let skipOpenApiExport = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--openapi-path' && argv[i + 1]) {
      openapiPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--schema-path' && argv[i + 1]) {
      schemaPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--skip-openapi-export') {
      skipOpenApiExport = true;
    }
  }

  return { openapiPath, schemaPath, skipOpenApiExport };
}

export async function generateContracts(options = {}) {
  const openapiPath = options.openapiPath ?? DEFAULT_OPENAPI_PATH;
  const schemaPath = options.schemaPath ?? DEFAULT_GENERATED_SCHEMA_PATH;
  const skipOpenApiExport = options.skipOpenApiExport ?? false;

  fs.mkdirSync(path.dirname(openapiPath), { recursive: true });
  fs.mkdirSync(path.dirname(schemaPath), { recursive: true });

  if (!skipOpenApiExport) {
    await runCommand('pnpm', ['--filter', '@orbyze/contracts', 'run', 'build'], {
      label: 'Compilação dos contratos usados pela API',
    });
    await runCommand(
      'pnpm',
      ['--filter', '@orbyze/api', 'exec', 'tsx', 'src/openapi/export-openapi.ts', openapiPath],
      {
        label: 'Exportação OpenAPI da API NestJS (sem banco/Redis)',
      },
    );
  }

  await runCommand('pnpm', ['exec', 'openapi-typescript', openapiPath, '-o', schemaPath], {
    label: 'Geração de tipos TypeScript a partir do OpenAPI',
  });

  const prettierConfig = path.join(REPO_ROOT, '.prettierrc.json');
  await runCommand(
    'pnpm',
    ['exec', 'prettier', '--config', prettierConfig, '--write', openapiPath, schemaPath],
    {
      label: 'Formatação determinística do contrato e tipos gerados',
    },
  );
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  const args = parseArgs(process.argv.slice(2));
  generateContracts(args)
    .then(() => {
      console.log(
        `\n[contracts:generate] OK — OpenAPI (${path.relative(REPO_ROOT, args.openapiPath)}) e tipos (${path.relative(REPO_ROOT, args.schemaPath)}) atualizados.`,
      );
    })
    .catch((error) => {
      console.error(`\n[contracts:generate] FALHA: ${error.message}`);
      process.exit(1);
    });
}
