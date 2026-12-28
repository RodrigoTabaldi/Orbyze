import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkMonorepoBoundaries } from './check-boundaries.mjs';

function runIsolatedBoundaryTest() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'orbyze-boundaries-'));
  try {
    const webFile = path.join(tempRoot, 'apps', 'web', 'src', 'forbidden.ts');
    const apiFile = path.join(tempRoot, 'apps', 'api', 'src', 'secret.ts');
    const workerFile = path.join(tempRoot, 'apps', 'worker', 'src', 'bad.ts');

    fs.mkdirSync(path.dirname(webFile), { recursive: true });
    fs.mkdirSync(path.dirname(apiFile), { recursive: true });
    fs.mkdirSync(path.dirname(workerFile), { recursive: true });

    fs.writeFileSync(apiFile, 'export const internalRule = true;\n', 'utf8');
    fs.writeFileSync(
      webFile,
      "import { internalRule } from '../../api/src/secret';\nexport const leaked = internalRule;\n",
      'utf8',
    );
    fs.writeFileSync(
      workerFile,
      "import { createApp } from '@orbyze/api';\nexport const bad = createApp;\n",
      'utf8',
    );

    const failureResult = checkMonorepoBoundaries(tempRoot);
    assert.equal(failureResult.ok, false, 'Esperava falha ao detectar imports proibidos');
    assert.ok(
      failureResult.violations.some(
        (v) => v.file === 'apps/web/src/forbidden.ts' && v.specifier === '../../api/src/secret',
      ),
      'Esperava reportar o caminho exato do import de apps/web para apps/api',
    );
    assert.ok(
      failureResult.violations.some(
        (v) => v.file === 'apps/worker/src/bad.ts' && v.specifier === '@orbyze/api',
      ),
      'Esperava reportar o import proibido de apps/worker para @orbyze/api',
    );

    // Remover os exemplos proibidos e validar novamente
    fs.unlinkSync(webFile);
    fs.unlinkSync(workerFile);

    const cleanResult = checkMonorepoBoundaries(tempRoot);
    assert.equal(cleanResult.ok, true, 'Esperava sucesso após remover os exemplos temporários');
    console.log(
      '[test:boundaries] OK — violação apps/web -> apps/api e apps/worker -> @orbyze/api detectadas e limpas em teste isolado.',
    );
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

runIsolatedBoundaryTest();
