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

export interface RadarCollectJobResult {
  skipped: boolean;
  reason?: string | null;
  status?: 'changed' | 'unchanged';
  itemsFound?: number;
}

export async function processRadarCollectJob(
  env: Pick<
    WorkerEnv,
    'API_INTERNAL_URL' | 'AI_SERVICE_URL' | 'WORKER_INTERNAL_SECRET' | 'FEED_SERVICE_TOKEN'
  >,
  payload: { sourceId: string; runId: string },
): Promise<RadarCollectJobResult> {
  const apiBase = env.API_INTERNAL_URL.replace(/\/+$/, '');
  const aiBase = env.AI_SERVICE_URL.replace(/\/+$/, '');

  const claimRes = await fetch(`${apiBase}/internal/v1/radar/runs/${payload.runId}/claim`, {
    method: 'POST',
    headers: { 'x-orbyze-worker-secret': env.WORKER_INTERNAL_SECRET },
    signal: AbortSignal.timeout(15000),
  });
  if (!claimRes.ok) {
    throw new Error(`Falha ao reivindicar execução Radar (HTTP ${claimRes.status}).`);
  }

  const claim = (await claimRes.json()) as {
    shouldFetch: boolean;
    reason?: string | null;
    endpointUrl?: string | null;
    etag?: string | null;
    lastModified?: string | null;
  };

  if (!claim.shouldFetch || !claim.endpointUrl) {
    return { skipped: true, reason: claim.reason ?? 'SKIPPED' };
  }

  let parseRes: Response;
  try {
    parseRes = await fetch(`${aiBase}/internal/v1/feeds/parse`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-orbyze-internal-secret': env.FEED_SERVICE_TOKEN,
      },
      body: JSON.stringify({
        sourceId: payload.sourceId,
        url: claim.endpointUrl,
        etag: claim.etag ?? null,
        lastModified: claim.lastModified ?? null,
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Erro de rede ao consultar serviço Python.';
    await fetch(`${apiBase}/internal/v1/radar/runs/${payload.runId}/fail`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-orbyze-worker-secret': env.WORKER_INTERNAL_SECRET,
      },
      body: JSON.stringify({
        errorCode: 'NETWORK_ERROR',
        errorMessage: message,
        transient: true,
      }),
      signal: AbortSignal.timeout(10000),
    }).catch(() => {});
    throw new Error(`Coleta Radar falhou (NETWORK_ERROR): ${message}`);
  }

  if (!parseRes.ok) {
    let errorCode = 'UPSTREAM_REJECTED';
    let transient = parseRes.status >= 500 || parseRes.status === 429;
    let retryAfter: string | null = null;
    let errorMessage = `Serviço Python retornou HTTP ${parseRes.status}.`;
    try {
      const errBody = (await parseRes.json()) as {
        detail?: { code?: string; transient?: boolean; retryAfter?: string | null };
      };
      if (errBody.detail?.code) {
        errorCode = errBody.detail.code;
      }
      if (typeof errBody.detail?.transient === 'boolean') {
        transient = errBody.detail.transient;
      }
      if (errBody.detail?.retryAfter) {
        retryAfter = errBody.detail.retryAfter;
      }
      errorMessage = `Falha na coleta (${errorCode}, HTTP ${parseRes.status}).`;
    } catch {
      // Mantém erro padrão se o corpo não for JSON.
    }

    await fetch(`${apiBase}/internal/v1/radar/runs/${payload.runId}/fail`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-orbyze-worker-secret': env.WORKER_INTERNAL_SECRET,
      },
      body: JSON.stringify({
        errorCode,
        errorMessage,
        transient,
        retryAfter,
      }),
      signal: AbortSignal.timeout(10000),
    }).catch(() => {});

    throw new Error(`Coleta Radar falhou (${errorCode}).`);
  }

  const parsed = (await parseRes.json()) as {
    status: 'changed' | 'unchanged';
    etag?: string | null;
    lastModified?: string | null;
    items?: Array<{
      externalId: string;
      title: string;
      url: string;
      publishedAt?: string | null;
      summary?: string | null;
      imageUrl?: string | null;
    }>;
    rejected?: number;
  };

  const completeRes = await fetch(`${apiBase}/internal/v1/radar/runs/${payload.runId}/complete`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-orbyze-worker-secret': env.WORKER_INTERNAL_SECRET,
    },
    body: JSON.stringify({
      status: parsed.status,
      etag: parsed.etag ?? null,
      lastModified: parsed.lastModified ?? null,
      items: parsed.items ?? [],
      rejected: parsed.rejected ?? 0,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!completeRes.ok) {
    throw new Error(`Falha ao persistir coleta Radar na API (HTTP ${completeRes.status}).`);
  }

  if (parsed.status === 'changed' && (parsed.items?.length ?? 0) > 0) {
    try {
      const autoRes = await fetch(`${apiBase}/internal/v1/radar/auto-publish`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-orbyze-worker-secret': env.WORKER_INTERNAL_SECRET,
        },
        body: JSON.stringify({ sourceId: payload.sourceId }),
        signal: AbortSignal.timeout(30000),
      });
      if (autoRes.ok) {
        const autoData = (await autoRes.json()) as {
          autoPublished?: { publishedCount?: number };
        };
        if ((autoData.autoPublished?.publishedCount ?? 0) > 0) {
          await fetch(`${apiBase}/internal/v1/editorial/refresh-news-selection`, {
            method: 'POST',
            headers: { 'x-orbyze-worker-secret': env.WORKER_INTERNAL_SECRET },
            signal: AbortSignal.timeout(30000),
          }).catch(() => {});
        }
      }
    } catch {
      // Falha na publicação automática não invalida a coleta já persistida.
    }
  }

  return {
    skipped: false,
    status: parsed.status,
    itemsFound: parsed.items?.length ?? 0,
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

  const refreshNewsSelection = shareInFlight(async () => {
    const response = await fetch(
      `${env.API_INTERNAL_URL.replace(/\/+$/, '')}/internal/v1/editorial/refresh-news-selection`,
      {
        method: 'POST',
        headers: { 'x-orbyze-worker-secret': env.WORKER_INTERNAL_SECRET },
        signal: AbortSignal.timeout(30000),
      },
    );
    if (!response.ok) {
      throw new Error(`Atualização da seleção de notícias falhou (HTTP ${response.status}).`);
    }
  });

  const triggerNewsSelectionRefresh = () => {
    void refreshNewsSelection().catch((error: unknown) => {
      console.error(
        `[worker] Atualização da seleção de notícias falhou: ${error instanceof Error ? error.message : 'erro desconhecido'}`,
      );
    });
  };
  const selectionRefreshIntervalMs = env.RADAR_SELECTION_REFRESH_MINUTES * 60 * 1000;
  const newsSelectionTimer = setInterval(triggerNewsSelectionRefresh, selectionRefreshIntervalMs);
  triggerNewsSelectionRefresh();

  const requestRadarSchedule = shareInFlight(async () => {
    const response = await fetch(
      `${env.API_INTERNAL_URL.replace(/\/+$/, '')}/internal/v1/radar/schedule-due`,
      {
        method: 'POST',
        headers: { 'x-orbyze-worker-secret': env.WORKER_INTERNAL_SECRET },
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!response.ok) {
      throw new Error(`Agendamento Radar indisponível (HTTP ${response.status}).`);
    }
  });

  let schedulingRadar = false;
  const triggerRadarSchedule = () => {
    if (schedulingRadar) return;
    schedulingRadar = true;
    void requestRadarSchedule()
      .catch((error: unknown) => {
        console.error(
          `[worker] Agendamento Radar falhou: ${error instanceof Error ? error.message : 'erro desconhecido'}`,
        );
      })
      .finally(() => {
        schedulingRadar = false;
      });
  };
  const radarSchedulerTimer = setInterval(triggerRadarSchedule, env.RADAR_SCHEDULER_INTERVAL_MS);

  const workers = ALL_QUEUE_DEFINITIONS.map((definition) => {
    const worker = new Worker(
      definition.name,
      async (job) => {
        if (definition.name === QUEUE_NAMES.RADAR_COLLECT) {
          const payload = radarCollectJobSchema.parse(job.data);
          return processRadarCollectJob(env, payload);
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
      clearInterval(newsSelectionTimer);
      clearInterval(radarSchedulerTimer);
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
