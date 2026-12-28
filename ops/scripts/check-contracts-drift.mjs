import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  DEFAULT_GENERATED_SCHEMA_PATH,
  DEFAULT_OPENAPI_PATH,
  generateContracts,
} from './generate-contracts.mjs';

function normalizeLineEndings(text) {
  return text.replace(/\r\n/g, '\n');
}

export async function checkContractsDrift(options = {}) {
  const committedOpenApiPath = options.committedOpenApiPath ?? DEFAULT_OPENAPI_PATH;
  const committedSchemaPath = options.committedSchemaPath ?? DEFAULT_GENERATED_SCHEMA_PATH;
  const sourceOpenApiOverride = options.sourceOpenApiOverride ?? null;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbyze-contracts-check-'));
  const tempOpenApiPath = sourceOpenApiOverride
    ? path.resolve(sourceOpenApiOverride)
    : path.join(tempDir, 'openapi.json');
  const tempSchemaPath = path.join(tempDir, 'api-schema.ts');

  try {
    await generateContracts({
      openapiPath: tempOpenApiPath,
      schemaPath: tempSchemaPath,
      skipOpenApiExport: Boolean(sourceOpenApiOverride),
    });

    const mismatches = [];

    if (!fs.existsSync(committedOpenApiPath)) {
      mismatches.push(`Arquivo ausente: ${committedOpenApiPath}`);
    } else if (!sourceOpenApiOverride) {
      const expected = normalizeLineEndings(fs.readFileSync(tempOpenApiPath, 'utf8'));
      const actual = normalizeLineEndings(fs.readFileSync(committedOpenApiPath, 'utf8'));
      if (expected !== actual) {
        mismatches.push(
          'plataforma/packages/contracts/openapi.json diverge do esquema OpenAPI atual da API.',
        );
      }
    }

    if (!fs.existsSync(committedSchemaPath)) {
      mismatches.push(`Arquivo ausente: ${committedSchemaPath}`);
    } else {
      const expected = normalizeLineEndings(fs.readFileSync(tempSchemaPath, 'utf8'));
      const actual = normalizeLineEndings(fs.readFileSync(committedSchemaPath, 'utf8'));
      if (expected !== actual) {
        mismatches.push(
          'plataforma/packages/contracts/src/generated/api-schema.ts diverge do contrato OpenAPI atual.',
        );
      }
    }

    return {
      ok: mismatches.length === 0,
      mismatches,
    };
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  let sourceOpenApiOverride = null;
  for (let i = 2; i < process.argv.length; i += 1) {
    if (process.argv[i] === '--openapi-override' && process.argv[i + 1]) {
      sourceOpenApiOverride = process.argv[i + 1];
      i += 1;
    }
  }

  checkContractsDrift({ sourceOpenApiOverride })
    .then((result) => {
      if (!result.ok) {
        console.error('\n[contracts:check] DIVERGÊNCIA DETECTADA entre contrato e cliente:');
        for (const msg of result.mismatches) {
          console.error(`  - ${msg}`);
        }
        console.error('Execute "pnpm contracts:generate" para sincronizar @orbyze/contracts.');
        process.exit(1);
      }
      console.log(
        '\n[contracts:check] OK — contrato OpenAPI e cliente TypeScript estão sincronizados.',
      );
    })
    .catch((error) => {
      console.error(`\n[contracts:check] FALHA: ${error.message}`);
      process.exit(1);
    });
}
