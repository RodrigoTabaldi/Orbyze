import { RadarCollectionUseCases } from '../src/modules/radar/application/radar-collection.use-cases.js';
import type { RadarQueueProducer } from '../src/modules/radar/application/radar-collection.port.js';
import {
  classifyCollectionFailure,
  computeBackoffDelayMs,
  type RadarCollectibleSource,
} from '../src/modules/radar/domain/radar-collection.entity.js';
import { InMemoryRadarCollectionRepository } from '../src/modules/radar/infrastructure/in-memory-radar-collection.repository.js';

function makeCollectibleSource(
  overrides: Partial<RadarCollectibleSource> = {},
): RadarCollectibleSource {
  return {
    id: 'src_1',
    slug: 'fonte-ia-teste',
    name: 'Fonte IA Teste',
    organization: 'Org Teste',
    category: 'INDEPENDENT_MEDIA',
    language: 'pt-BR',
    topics: ['ia'],
    approvedDomains: ['exemplo.org'],
    approvedEndpoints: ['https://exemplo.org/feed.xml'],
    sourceType: 'INDEPENDENT_REPORTING',
    independence: 'INDEPENDENT',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 60,
    maxItemsPerRun: 2,
    maxRequestsPerHour: 2,
    status: 'APPROVED',
    isDemo: false,
    ownerUserId: 'usr_1',
    rightsReviewedAt: '2026-12-28T00:00:00.000Z',
    rightsReviewedById: 'usr_1',
    rightsVerificationRef: 'DOC-1',
    rightsNotes: null,
    rights: {
      allowCollect: 'ALLOWED',
      allowStore: 'ALLOWED',
      allowSendToAi: 'DENIED',
      allowSummarize: 'DENIED',
      allowTranslate: 'DENIED',
      allowExcerptDisplay: 'ALLOWED',
      allowImageUse: 'DENIED',
    },
    createdAt: '2026-12-28T00:00:00.000Z',
    updatedAt: '2026-12-28T00:00:00.000Z',
    collectionState: {
      lastCollectedAt: null,
      nextCollectAt: null,
      consecutiveFailures: 0,
      backoffUntil: null,
      lastEtag: null,
      lastLastModified: null,
      lastErrorCode: null,
      lastErrorAt: null,
    },
    ...overrides,
  };
}

describe('Etapa 2 — Radar: agendamento, idempotência, limites, backoff e concorrência', () => {
  it('agenda apenas fontes aprovadas e elegíveis, respeitando pausa, demo e janela de frequência', async () => {
    const repo = new InMemoryRadarCollectionRepository();
    const enqueued: Array<{ sourceId: string; runId: string }> = [];
    const producer: RadarQueueProducer = {
      async enqueueCollectJob(payload) {
        enqueued.push(payload);
        return `job_${payload.runId}`;
      },
    };
    const useCases = new RadarCollectionUseCases(repo, producer);
    const now = new Date('2026-12-28T12:00:00.000Z');

    repo.sources.set('src_ok', makeCollectibleSource({ id: 'src_ok' }));
    repo.sources.set(
      'src_paused',
      makeCollectibleSource({ id: 'src_paused', slug: 'pausada', status: 'PAUSED' }),
    );
    repo.sources.set(
      'src_demo',
      makeCollectibleSource({ id: 'src_demo', slug: 'demo', isDemo: true }),
    );
    repo.sources.set(
      'src_future',
      makeCollectibleSource({
        id: 'src_future',
        slug: 'futura',
        collectionState: {
          ...makeCollectibleSource().collectionState,
          nextCollectAt: '2026-12-28T12:30:00.000Z',
        },
      }),
    );

    const first = await useCases.scheduleDueSources(now);
    expect(first.scheduled).toHaveLength(1);
    expect(first.scheduled[0]?.sourceId).toBe('src_ok');
    expect(enqueued).toHaveLength(1);

    // Segunda chamada concorrente enquanto há run QUEUED não pode duplicar
    const second = await useCases.scheduleDueSources(now);
    expect(second.scheduled).toHaveLength(0);
    expect(enqueued).toHaveLength(1);

    // Disparo manual concorrente enquanto há run ativo deve falhar com 409
    await expect(
      useCases.triggerManualCollection('src_ok', { userId: 'usr_editor' }, now),
    ).rejects.toMatchObject({ code: 'COLLECTION_ALREADY_IN_PROGRESS', statusCode: 409 });
  });

  it('garante idempotência de pautas, respeita maxItemsPerRun e nunca publica itens coletados', async () => {
    const repo = new InMemoryRadarCollectionRepository();
    const producer: RadarQueueProducer = {
      async enqueueCollectJob(payload) {
        return `job_${payload.runId}`;
      },
    };
    const useCases = new RadarCollectionUseCases(repo, producer);
    repo.sources.set('src_1', makeCollectibleSource({ maxItemsPerRun: 2 }));

    const run1 = await useCases.triggerManualCollection('src_1', { userId: 'usr_editor' });
    const claim1 = await useCases.claimRunForExecution(run1.id);
    expect(claim1.shouldFetch).toBe(true);

    const res1 = await useCases.completeRun(run1.id, {
      status: 'changed',
      etag: '"etag-1"',
      items: [
        {
          externalId: 'guid-1',
          title: 'Novo modelo aberto',
          url: 'https://exemplo.org/n1',
          publishedAt: '2026-12-28T10:00:00.000Z',
        },
        {
          externalId: 'guid-2',
          title: 'Regulação em debate',
          url: 'https://exemplo.org/n2',
          publishedAt: '2026-12-28T11:00:00.000Z',
        },
        {
          externalId: 'guid-3',
          title: 'Excedente ignorado pelo limite',
          url: 'https://exemplo.org/n3',
          publishedAt: '2026-12-28T11:30:00.000Z',
        },
      ],
      rejected: 1,
    });

    expect(res1.itemsCreated).toBe(2);
    expect(res1.itemsUpdated).toBe(0);
    expect(res1.run.status).toBe('SUCCEEDED');
    expect(res1.run.itemsRejected).toBe(1);
    expect(repo.items.size).toBe(2);
    for (const item of repo.items.values()) {
      expect(item.isPublished).toBe(false);
      expect(item.status).toBe('COLLECTED');
    }

    // Nova coleta com os mesmos itens atualiza sem duplicar
    const run2 = await useCases.triggerManualCollection('src_1', { userId: 'usr_editor' });
    await useCases.claimRunForExecution(run2.id);
    const res2 = await useCases.completeRun(run2.id, {
      status: 'changed',
      items: [
        {
          externalId: 'guid-1',
          title: 'Novo modelo aberto (atualizado)',
          url: 'https://exemplo.org/n1',
          publishedAt: '2026-12-28T10:00:00.000Z',
        },
      ],
    });
    expect(res2.itemsCreated).toBe(0);
    expect(res2.itemsUpdated).toBe(1);
    expect(repo.items.size).toBe(2);
  });

  it('marca execução como SKIPPED se fonte for pausada antes do claim', async () => {
    const repo = new InMemoryRadarCollectionRepository();
    const producer: RadarQueueProducer = {
      async enqueueCollectJob(payload) {
        return `job_${payload.runId}`;
      },
    };
    const useCases = new RadarCollectionUseCases(repo, producer);
    const source = makeCollectibleSource();
    repo.sources.set(source.id, source);

    const run = await useCases.triggerManualCollection(source.id, { userId: 'usr_editor' });
    repo.sources.set(source.id, { ...source, status: 'PAUSED' });

    const claim = await useCases.claimRunForExecution(run.id);
    expect(claim.shouldFetch).toBe(false);
    expect(claim.reason).toBe('SOURCE_PAUSED');
    expect(repo.runs.get(run.id)?.status).toBe('SKIPPED');
  });

  it('classifica falhas permanentes vs transitórias e aplica backoff exponencial', async () => {
    expect(classifyCollectionFailure('ORIGIN_FORBIDDEN')).toBe('PERMANENT_FORBIDDEN');
    expect(classifyCollectionFailure('INVALID_FEED')).toBe('PERMANENT_INVALID_FEED');
    expect(classifyCollectionFailure('UPSTREAM_TEMPORARY', true)).toBe('TRANSIENT_UPSTREAM');
    expect(classifyCollectionFailure('NETWORK_ERROR', true)).toBe('TRANSIENT_NETWORK');

    expect(computeBackoffDelayMs(1)).toBe(60_000);
    expect(computeBackoffDelayMs(2)).toBe(120_000);
    expect(computeBackoffDelayMs(1, '180')).toBe(180_000);

    const repo = new InMemoryRadarCollectionRepository();
    const producer: RadarQueueProducer = {
      async enqueueCollectJob(payload) {
        return `job_${payload.runId}`;
      },
    };
    const useCases = new RadarCollectionUseCases(repo, producer);
    repo.sources.set('src_1', makeCollectibleSource({ maxRequestsPerHour: 5 }));

    const run = await useCases.triggerManualCollection('src_1', { userId: 'usr_editor' });
    await useCases.claimRunForExecution(run.id);
    const failed = await useCases.failRun(
      run.id,
      {
        errorCode: 'ORIGIN_FORBIDDEN',
        errorMessage: 'Rede proibida recusada pelo transporte Python.',
        transient: false,
      },
      new Date('2026-12-28T12:00:00.000Z'),
    );

    expect(failed.status).toBe('FAILED');
    expect(failed.failureClass).toBe('PERMANENT_FORBIDDEN');
    expect(failed.nextRetryAt).toBeNull();
    expect(repo.sources.get('src_1')?.collectionState.consecutiveFailures).toBe(1);

    const retried = await useCases.reprocessRun(run.id, { userId: 'usr_editor' });
    expect(retried.trigger).toBe('RETRY');
    expect(retried.attempt).toBe(2);
  });
});
