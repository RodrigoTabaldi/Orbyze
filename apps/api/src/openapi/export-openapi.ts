import fs from 'node:fs';
import path from 'node:path';
import { buildOpenApiDocument } from './create-openapi-document.js';

async function main(): Promise<void> {
  const outputPath = process.argv[2];
  if (!outputPath) {
    console.error('Uso: tsx src/openapi/export-openapi.ts <caminho-de-saida.json>');
    process.exit(1);
  }

  const resolvedOutput = path.resolve(outputPath);
  const document = await buildOpenApiDocument();
  fs.mkdirSync(path.dirname(resolvedOutput), { recursive: true });
  fs.writeFileSync(resolvedOutput, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
  console.log(`[openapi] Esquema exportado para ${resolvedOutput}`);
}

main().catch((error: unknown) => {
  console.error('[openapi] Falha ao exportar esquema:', error);
  process.exit(1);
});
