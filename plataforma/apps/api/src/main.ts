import { loadApiEnv } from './config/env.js';
import { createApp } from './create-app.js';

async function bootstrap(): Promise<void> {
  const env = loadApiEnv();
  const app = await createApp({ env });

  await app.listen(env.API_PORT, env.API_HOST);
  console.log(`[api] Orbyze API ouvindo em http://${env.API_HOST}:${env.API_PORT}`);
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Erro desconhecido ao iniciar a API.';
  console.error(`[api] Falha na inicialização: ${message}`);
  process.exit(1);
});
