import { describe, expect, it } from 'vitest';
import { QUEUE_NAMES } from '@orbyze/contracts/queues';
import { WorkerEnvValidationError, loadWorkerEnv } from '../src/config/env';
import { runWorkerDiagnostic, waitForRedisWithBackoff } from '../src/index';

describe('@orbyze/worker diagnostic & lifecycle', () => {
  it('valida o carregamento de BullMQ e contratos sem consumir filas', () => {
    const report = runWorkerDiagnostic();

    expect(report).toEqual({
      status: 'ok',
      service: 'worker',
      bullmqLoaded: true,
      consumesQueues: false,
      registeredQueues: [QUEUE_NAMES.RADAR_COLLECT, QUEUE_NAMES.CONTENT_INDEX],
    });
  });

  it('recusa inicialização sem REDIS_URL citando apenas o nome ausente', () => {
    let caught: unknown;
    try {
      loadWorkerEnv({ REDIS_KEY_PREFIX: 'orbyze:test' }, { loadDotEnv: false });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(WorkerEnvValidationError);
    const err = caught as WorkerEnvValidationError;
    expect(err.invalidKeys).toEqual(['REDIS_URL']);
    expect(err.message).toContain('REDIS_URL');
  });

  it('aguarda o Redis com tentativas espaçadas na inicialização', async () => {
    let calls = 0;
    const delays: number[] = [];

    const attempts = await waitForRedisWithBackoff({
      maxRetries: 4,
      baseDelayMs: 100,
      pingFn: async () => {
        calls += 1;
        return calls >= 3;
      },
      sleepFn: async (ms) => {
        delays.push(ms);
      },
    });

    expect(attempts).toBe(3);
    expect(delays).toEqual([100, 200]);
  });
});
