import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import {
  ALL_QUEUE_DEFINITIONS,
  QUEUE_NAMES,
  contentIndexJobSchema,
  radarCollectJobSchema,
  type QueueName,
} from '@orbyze/contracts/queues';
import type { WorkerEnv } from './config/env';

export interface WorkerDiagnosticReport {
  status: 'ok';
  service: 'worker';
  bullmqLoaded: boolean;
  consumesQueues: false;
  registeredQueues: QueueName[];
}

export function runWorkerDiagnostic(): WorkerDiagnosticReport {
  const bullmqLoaded = typeof Queue === 'function' && typeof Worker === 'function';
  if (!bullmqLoaded) {
    throw new Error('Falha ao carregar primitivas do BullMQ.');
  }

  // Validação em memória dos contratos de fila sem abrir conexão Redis nem consumir jobs.
  radarCollectJobSchema.parse({ sourceId: 'diagnostic-source', runId: 'diagnostic-run' });
  contentIndexJobSchema.parse({ contentId: 'diagnostic-content', revisionId: 'diagnostic-rev' });

  return {
    status: 'ok',
    service: 'worker',
    bullmqLoaded,
    consumesQueues: false,
    registeredQueues: ALL_QUEUE_DEFINITIONS.map((entry) => entry.name),
  };
}

export interface WaitForRedisOptions {
  maxRetries: number;
  baseDelayMs: number;
  pingFn: () => Promise<boolean>;
  sleepFn?: (ms: number) => Promise<void>;
  onRetry?: (attempt: number, delayMs: number) => void;
}

export async function waitForRedisWithBackoff(options: WaitForRedisOptions): Promise<number> {
  const sleep =
    options.sleepFn ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));

  for (let attempt = 1; attempt <= options.maxRetries; attempt += 1) {
    const ok = await options.pingFn().catch(() => false);
    if (ok) {
      return attempt;
    }

    if (attempt < options.maxRetries) {
      const delayMs = Math.min(options.baseDelayMs * Math.pow(2, attempt - 1), 10_000);
      options.onRetry?.(attempt, delayMs);
      await sleep(delayMs);
    }
  }

  throw new Error(
    `Redis indisponível após ${options.maxRetries} tentativa(s) de conexão na inicialização do worker.`,
  );
}

export interface ManagedWorkerHandle {
  workers: Worker[];
  shutdown(reason: string): Promise<void>;
}

export function shareInFlight(operation: () => Promise<void>): () => Promise<void> {
  let pending: Promise<void> | undefined;
  return () => {
    if (!pending) {
      pending = operation().finally(() => {
        pending = undefined;
      });
    }
    return pending;
  };
}

export async function startWorkerRuntime(env: WorkerEnv): Promise<ManagedWorkerHandle> {
  const probeClient = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    retryStrategy: () => null,
  });
  probeClient.on('error', () => {});

  try {
    await waitForRedisWithBackoff({
      maxRetries: env.WORKER_REDIS_MAX_RETRIES,
      baseDelayMs: env.WORKER_REDIS_RETRY_DELAY_MS,
      pingFn: async () => {
        if (probeClient.status === 'wait' || probeClient.status === 'end') {
          await probeClient.connect();
        }
        return (await probeClient.ping()) === 'PONG';
      },
      onRetry: (attempt, delayMs) => {
        console.warn(
          `[worker] Redis ainda indisponível (tentativa ${attempt}/${env.WORKER_REDIS_MAX_RETRIES}). Nova tentativa em ${delayMs} ms.`,
        );
      },
    });
  } finally {
    await probeClient.quit().catch(() => probeClient.disconnect());
  }

  const requestEditorialProcessing = async (): Promise<void> => {
    const response = await fetch(
      `${env.API_INTERNAL_URL.replace(/\/+$/, '')}/internal/v1/editorial/process-events`,
      {
        method: 'POST',
        headers: { 'x-orbyze-worker-secret': env.WORKER_INTERNAL_SECRET },
        signal: AbortSignal.timeout(65000),
      },
    );
    if (!response.ok)
      throw new Error(`Processamento editorial indisponível (HTTP ${response.status}).`);
    const result = (await response.json()) as { busy?: boolean; failedEvents?: number };
    if (result.busy || result.failedEvents)
      throw new Error('Eventos editoriais ocupados ou com falha; nova tentativa necessária.');
  };

  // A reconciliação e os jobs compartilham o mesmo processamento para não
  // disputarem o bloqueio editorial entre si dentro deste processo.
  const processEditorialEvents = shareInFlight(requestEditorialProcessing);

  let reconciling = false;
  const reconcile = () => {
    if (reconciling) return;
    reconciling = true;
    void processEditorialEvents()
      .catch((error: unknown) => {
        console.error(
          `[worker] Reconciliação editorial falhou: ${error instanceof Error ? error.message : 'erro desconhecido'}`,
        );
      })
      .finally(() => {
        reconciling = false;
      });
  };
  const reconciliationTimer = setInterval(reconcile, 30000);
  reconcile();

  const workers = ALL_QUEUE_DEFINITIONS.map((definition) => {
    const worker = new Worker(
      definition.name,
      async (job) => {
        if (definition.name === QUEUE_NAMES.RADAR_COLLECT) {
          // Não confirmar coletas enquanto o fluxo de persistência não estiver integrado.
          radarCollectJobSchema.parse(job.data);
          throw new Error('Coleta Radar ainda não integrada; tarefa preservada como falha.');
        }
        contentIndexJobSchema.parse(job.data);
        await processEditorialEvents();
        return { processed: true };
      },
      {
        connection: { url: env.REDIS_URL, maxRetriesPerRequest: null },
        prefix: env.REDIS_KEY_PREFIX,
        concurrency: 2,
      },
    );
    worker.on('error', (error) => {
      console.error(`[worker] Erro na fila ${definition.name}: ${error.message}`);
    });
    return worker;
  });

  let shuttingDown = false;

  return {
    workers,
    async shutdown(reason: string): Promise<void> {
      if (shuttingDown) {
        return;
      }
      shuttingDown = true;
      clearInterval(reconciliationTimer);
      console.log(
        `[worker] Recebido ${reason}. Interrompendo novas reservas e aguardando jobs em curso (limite ${env.WORKER_SHUTDOWN_TIMEOUT_MS} ms)...`,
      );

      // Pausa novas reservas de tarefas imediatamente.
      await Promise.allSettled(workers.map((worker) => worker.pause(true)));

      // Aguarda fechamento gracioso até o prazo configurado.
      const closeAll = Promise.allSettled(workers.map((worker) => worker.close()));
      let timer: NodeJS.Timeout | undefined;
      try {
        await Promise.race([
          closeAll,
          new Promise<void>((resolve) => {
            timer = setTimeout(resolve, env.WORKER_SHUTDOWN_TIMEOUT_MS);
          }),
        ]);
      } finally {
        if (timer) {
          clearTimeout(timer);
        }
      }
      console.log('[worker] Conexões encerradas.');
    },
  };
}
