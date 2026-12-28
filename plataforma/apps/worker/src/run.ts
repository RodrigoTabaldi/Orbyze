import { loadWorkerEnv } from './config/env';
import { startWorkerRuntime } from './index';

async function main(): Promise<void> {
  const env = loadWorkerEnv();
  const runtime = await startWorkerRuntime(env);

  console.log(
    `[worker] Conectado ao Redis (prefixo "${env.REDIS_KEY_PREFIX}"). Filas ativas: ${runtime.workers.map((w) => w.name).join(', ')}.`,
  );

  const handleSignal = (signal: string) => {
    void runtime.shutdown(signal).finally(() => process.exit(0));
  };

  process.on('SIGTERM', () => handleSignal('SIGTERM'));
  process.on('SIGINT', () => handleSignal('SIGINT'));
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Erro desconhecido no worker.';
  console.error(`[worker] Falha na inicialização: ${message}`);
  process.exit(1);
});
