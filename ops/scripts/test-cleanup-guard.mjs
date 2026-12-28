import assert from 'node:assert/strict';
import { assertSafeTestCleanupTarget } from './test-cleanup.mjs';

function runCleanupGuardTests() {
  // 1. Deve rejeitar banco de desenvolvimento sem sufixo _test
  assert.throws(
    () =>
      assertSafeTestCleanupTarget({
        nodeEnv: 'test',
        databaseUrl: 'postgresql://orbyze:pw@127.0.0.1:5432/orbyze_dev',
      }),
    /sufixo obrigatório "_test"/,
  );

  // 2. Deve rejeitar host externo mesmo com sufixo _test
  assert.throws(
    () =>
      assertSafeTestCleanupTarget({
        nodeEnv: 'test',
        databaseUrl: 'postgresql://orbyze:pw@db.producao.exemplo.com:5432/orbyze_test',
      }),
    /host externo/,
  );

  // 3. Deve rejeitar NODE_ENV=production
  assert.throws(
    () =>
      assertSafeTestCleanupTarget({
        nodeEnv: 'production',
        databaseUrl: 'postgresql://orbyze:pw@127.0.0.1:5432/orbyze_test',
      }),
    /production/,
  );

  // 4. Deve rejeitar prefixo Redis de desenvolvimento
  assert.throws(
    () =>
      assertSafeTestCleanupTarget({
        nodeEnv: 'test',
        redisUrl: 'redis://127.0.0.1:6379/0',
        redisPrefix: 'orbyze:dev',
      }),
    /orbyze:test:/,
  );

  // 5. Deve aceitar banco local com sufixo _test e prefixo orbyze:test:*
  assert.doesNotThrow(() =>
    assertSafeTestCleanupTarget({
      nodeEnv: 'test',
      databaseUrl: 'postgresql://orbyze:pw@127.0.0.1:5432/orbyze_test_ci_123',
      redisUrl: 'redis://127.0.0.1:6379/0',
      redisPrefix: 'orbyze:test:ci-123',
    }),
  );

  console.log('[test:cleanup-guard] OK — travas de banco _test e ambiente externo verificadas.');
}

runCleanupGuardTests();
