import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { loadApiEnv } from '../config/env.js';
import { createApp } from '../create-app.js';
import type { HealthProbes } from '../health/dependencies.service.js';
import { InMemoryToolCatalogReader } from '../modules/catalog/infrastructure/in-memory-tool-catalog.reader.js';
import { InMemoryArticleReader } from '../modules/editorial/infrastructure/in-memory-article.reader.js';
import { InMemoryConceptGraphRepository } from '../modules/editorial/infrastructure/in-memory-concept-graph.repository.js';
import { NoopWebRevalidationAdapter } from '../modules/editorial/infrastructure/web-revalidation.adapter.js';
import { InMemoryMailSender } from '../modules/identity/infrastructure/smtp-mail.sender.js';
import { InMemoryExerciseRepository } from '../modules/learning/infrastructure/in-memory-exercise.repository.js';
import {
  InMemoryGuideReader,
  InMemoryLearningProgressReader,
} from '../modules/learning/infrastructure/in-memory-guide.reader.js';
import { InMemoryRadarEditorialReviewRepository } from '../modules/radar/infrastructure/in-memory-radar-editorial-review.repository.js';
import { InMemoryRadarSourceRepository } from '../modules/radar/infrastructure/in-memory-radar-source.repository.js';
import { InMemoryRadarTriageRepository } from '../modules/radar/infrastructure/in-memory-radar-triage.repository.js';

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
    return { jobId: 'openapi-noop', queue: queueName };
  },
};

export async function buildOpenApiDocument(): Promise<OpenAPIObject> {
  const env = loadApiEnv(
    {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://openapi:noop@127.0.0.1:5432/orbyze_openapi',
      REDIS_URL: 'redis://127.0.0.1:6379/0',
      REDIS_KEY_PREFIX: 'orbyze:openapi',
    },
    { loadDotEnv: false },
  );

  const conceptRepo = new InMemoryConceptGraphRepository();
  const app = await createApp({
    logger: false,
    env,
    probes: NOOP_PROBES,
    articleReader: new InMemoryArticleReader(),
    conceptGraphReader: conceptRepo,
    conceptGraphWriter: conceptRepo,
    toolCatalogReader: new InMemoryToolCatalogReader(),
    webRevalidationPort: new NoopWebRevalidationAdapter(),
    exerciseRepository: new InMemoryExerciseRepository(),
    guideReader: new InMemoryGuideReader(),
    learningProgressReader: new InMemoryLearningProgressReader(),
    mailSender: new InMemoryMailSender(),
    radarSourceRepository: new InMemoryRadarSourceRepository(),
    radarTriageRepository: new InMemoryRadarTriageRepository(),
    radarEditorialReviewRepository: new InMemoryRadarEditorialReviewRepository(),
  });

  try {
    const config = new DocumentBuilder()
      .setTitle('Orbyze API')
      .setDescription(
        'Contrato público REST da plataforma Orbyze (todas as datas em UTC ISO-8601; campos opcionais/nulos explicitamente tipados).',
      )
      .setVersion('0.5.0')
      .addTag('Editorial', 'Consultas públicas do Orbyze Radar e conteúdos editoriais.')
      .addTag('Atlas', 'Mapa interativo de conceitos de IA e relações de pré-requisito.')
      .addTag('Catalog', 'Catálogo, comparação de ferramentas e calculadora de consumo (Tools).')
      .addTag('Identity', 'Sessão autenticada, perfil próprio e configuração pública de login.')
      .addTag('Admin Identity', 'Gestão administrativa de papéis com auditoria.')
      .addTag('Admin Editorial', 'Fluxo editorial autenticado.')
      .addTag('Admin Radar', 'Cadastro e governança de fontes do Radar.')
      .addTag('Admin Moderation', 'Fila privada de denúncias para moderação.')
      .addTag('Academy', 'Guias, aulas ordenadas e progresso na Orbyze Academy.')
      .addTag('Labs', 'Exercícios práticos e correção determinística no Orbyze Labs.')
      .addTag('Tutor', 'Tutor com fontes e modo local sem envio de gabaritos ou dados privados.')
      .build();

    return SwaggerModule.createDocument(app, config, {
      operationIdFactory: (_controllerKey: string, methodKey: string) => methodKey,
    });
  } finally {
    await app.close();
  }
}
