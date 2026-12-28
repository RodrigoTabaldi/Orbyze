import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import {
  estimateApiMonthlyCost,
  EstimatorValidationError,
} from '../src/modules/catalog/domain/cost-estimator.js';
import { InMemoryToolCatalogReader } from '../src/modules/catalog/infrastructure/in-memory-tool-catalog.reader.js';
import { InMemoryMailSender } from '../src/modules/identity/infrastructure/smtp-mail.sender.js';

const NOOP_PROBES: HealthProbes = {
  async checkDatabase() {
    return true;
  },
  async checkQueue() {
    return true;
  },
  async readDatabaseProbe() {
    return { reachable: true, serverTimeUtc: '2026-01-01T00:00:00.000Z' };
  },
  async enqueueJob(queueName) {
    return { jobId: 'test-noop', queue: queueName };
  },
};

describe('Orbyze Tools: filtros, comparador e calculadora decimal (domínio e HTTP)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/orbyze_test',
        REDIS_URL: 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: 'orbyze:test:tools',
      },
      { loadDotEnv: false },
    );

    app = await createApp({
      logger: false,
      env,
      probes: NOOP_PROBES,
      toolCatalogReader: new InMemoryToolCatalogReader(),
      mailSender: new InMemoryMailSender(),
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('T1 — filtra por atas, português e gratuito excluindo ferramenta sem gratuidade informada', async () => {
    const allRes = await request(app.getHttpServer()).get('/api/v1/tools').expect(200);
    expect(allRes.body.items).toHaveLength(4);

    const filteredRes = await request(app.getHttpServer())
      .get('/api/v1/tools?task=atas&inputLanguage=pt&free=true')
      .expect(200);

    const slugs = (filteredRes.body.items as Array<{ slug: string }>).map((i) => i.slug);
    expect(slugs).toEqual(['organizador-atas-demo', 'modelo-aberto-local-demo']);
    // Ferramenta com freeTier: 'unknown' e ferramenta paga ficam fora
    expect(slugs).not.toContain('assistente-sem-gratuidade-informada-demo');
    expect(slugs).not.toContain('api-texto-compacta-demo');
  });

  it('T2 — mantém ordem personalizada de 4 opções, rejeita duplicatas e 5 opções com 400 e não auto-preenche ausentes', async () => {
    const customOrder = [
      'assistente-sem-gratuidade-informada-demo',
      'modelo-aberto-local-demo',
      'api-texto-compacta-demo',
      'organizador-atas-demo',
    ];

    const res = await request(app.getHttpServer())
      .get(`/api/v1/tools/compare?slugs=${customOrder.join(',')}`)
      .expect(200);

    expect((res.body.items as Array<{ slug: string }>).map((i) => i.slug)).toEqual(customOrder);
    expect(res.body.unavailableSlugs).toEqual([]);

    // Slug duplicado -> 400
    await request(app.getHttpServer())
      .get('/api/v1/tools/compare?slugs=organizador-atas-demo,organizador-atas-demo')
      .expect(400);

    // Cinco opções -> 400
    await request(app.getHttpServer())
      .get(
        '/api/v1/tools/compare?slugs=organizador-atas-demo,modelo-aberto-local-demo,api-texto-compacta-demo,assistente-sem-gratuidade-informada-demo,extra-slug',
      )
      .expect(400);

    // Apenas uma opção -> 400
    await request(app.getHttpServer())
      .get('/api/v1/tools/compare?slugs=organizador-atas-demo')
      .expect(400);

    // Slug inexistente/arquivado é reportado em unavailableSlugs sem completar automaticamente
    const missingRes = await request(app.getHttpServer())
      .get('/api/v1/tools/compare?slugs=organizador-atas-demo,slug-arquivado')
      .expect(200);
    expect((missingRes.body.items as Array<{ slug: string }>).map((i) => i.slug)).toEqual([
      'organizador-atas-demo',
    ]);
    expect(missingRes.body.unavailableSlugs).toEqual(['slug-arquivado']);
  });

  it('T3 + exemplo do Raio X — calcula com precisão decimal exata e arredondamento half-up', async () => {
    // Caso T3: 1 chamada, 1000 entrada, 1000 saída a R$ 4/M -> 0.004 + 0.004 = 0.008 -> total 0.01
    const t3 = await request(app.getHttpServer())
      .post('/api/v1/tools/estimate')
      .send({
        calls: 1,
        inputTokens: 1000,
        outputTokens: 1000,
        currency: 'BRL',
        inputPerMillion: '4',
        outputPerMillion: '4',
      })
      .expect(200);

    expect(t3.body.input).toBe('0.00');
    expect(t3.body.output).toBe('0.00');
    expect(t3.body.total).toBe('0.01');
    expect(t3.body.roundedItemsDiffer).toBe(true);
    expect(t3.body.roundingNote).toBeTruthy();

    // Exemplo do Raio X: 10.000 chamadas, 800 entrada a R$ 2/M, 200 saída a R$ 8/M -> 16 + 16 = 32
    const rx = await request(app.getHttpServer())
      .post('/api/v1/tools/estimate')
      .send({
        calls: 10000,
        inputTokens: 800,
        outputTokens: 200,
        currency: 'BRL',
        inputPerMillion: '2.00',
        outputPerMillion: '8.00',
      })
      .expect(200);

    expect(rx.body).toEqual(
      expect.objectContaining({
        input: '16.00',
        output: '16.00',
        total: '32.00',
        currency: 'BRL',
        roundedItemsDiffer: false,
      }),
    );

    // Zero aceito, vírgula em português e até 6 casas decimais
    const zeroAndComma = estimateApiMonthlyCost({
      calls: 0,
      inputTokens: 500,
      outputTokens: 100,
      currency: 'USD',
      inputPerMillion: '0,000001',
      outputPerMillion: '1,25',
    });
    expect(zeroAndComma.total).toBe('0.00');

    // Rejeições de limites e entradas inválidas
    expect(() =>
      estimateApiMonthlyCost({
        calls: -1,
        inputTokens: 100,
        outputTokens: 100,
        currency: 'BRL',
        inputPerMillion: '2',
        outputPerMillion: '2',
      }),
    ).toThrow(EstimatorValidationError);

    expect(() =>
      estimateApiMonthlyCost({
        calls: 10_000_001,
        inputTokens: 100,
        outputTokens: 100,
        currency: 'BRL',
        inputPerMillion: '2',
        outputPerMillion: '2',
      }),
    ).toThrow(EstimatorValidationError);

    await request(app.getHttpServer())
      .post('/api/v1/tools/estimate')
      .send({
        calls: 100,
        inputTokens: 100,
        outputTokens: 100,
        currency: 'BRL',
        inputPerMillion: '1.234,56',
        outputPerMillion: '2.00',
      })
      .expect(400);
  });
});
