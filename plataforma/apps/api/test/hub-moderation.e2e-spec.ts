import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import { InMemoryCommentRateLimiter } from '../src/modules/community/infrastructure/comment-rate-limiter.service.js';
import { InMemoryCommunityRepository } from '../src/modules/community/infrastructure/in-memory-comment.repository.js';
import type { AuthenticatedAccount } from '../src/modules/identity/domain/account.entity.js';
import type { AuthSessionResolver } from '../src/modules/identity/application/identity-repository.port.js';

const NOOP_PROBES: HealthProbes = {
  async checkDatabase() {
    return true;
  },
  async checkQueue() {
    return true;
  },
  async readDatabaseProbe() {
    return { reachable: true, serverTimeUtc: new Date().toISOString() };
  },
  async enqueueJob(queueName) {
    return { jobId: 'e2e-hub', queue: queueName };
  },
};

const TEST_ACCOUNTS: Record<string, AuthenticatedAccount> = {
  'token-unverified': {
    id: 'usr_unverified',
    displayName: 'Sem Email Confirmado',
    email: 'sem@privado.local',
    emailVerified: false,
    roles: ['member'],
  },
  'token-member-1': {
    id: 'usr_member_1',
    displayName: 'Mariana Costa',
    email: 'mariana@privado.local',
    emailVerified: true,
    roles: ['member'],
  },
  'token-member-2': {
    id: 'usr_member_2',
    displayName: 'Lucas Almeida',
    email: 'lucas@privado.local',
    emailVerified: true,
    roles: ['member'],
  },
  'token-mod': {
    id: 'usr_moderator',
    displayName: 'Carla Moderação',
    email: 'carla@privado.local',
    emailVerified: true,
    roles: ['member', 'moderator'],
  },
};

describe('Etapa 14 — Orbyze Hub e Moderação HTTP (visitor, 2 membros e 1 moderador)', () => {
  let app: INestApplication;
  let repo: InMemoryCommunityRepository;

  beforeEach(async () => {
    repo = new InMemoryCommunityRepository();
    for (const acc of Object.values(TEST_ACCOUNTS)) {
      repo.registerUserDisplayName(acc.id, acc.displayName);
    }

    const sessionResolver: AuthSessionResolver = {
      async resolveFromHeaders(headers) {
        const raw = headers['x-test-token'];
        const token = Array.isArray(raw) ? raw[0] : raw;
        return token ? (TEST_ACCOUNTS[token] ?? null) : null;
      },
    };

    app = await createApp({
      logger: false,
      probes: NOOP_PROBES,
      communityRepository: repo,
      commentRateLimiter: new InMemoryCommentRateLimiter(),
      sessionResolver,
      env: loadApiEnv(
        {
          NODE_ENV: 'test',
          DATABASE_URL: 'postgresql://orbyze:orbyze@127.0.0.1:5432/orbyze_test',
          REDIS_URL: 'redis://127.0.0.1:6379/0',
          REDIS_KEY_PREFIX: 'orbyze:e2e:hub',
          AUTH_SECRET: 'test_secret_with_at_least_thirty_two_characters_long',
          AUTH_TRUSTED_ORIGINS: 'http://127.0.0.1:3000',
          AUTH_GOOGLE_ENABLED: 'false',
          AI_PROVIDER_ENABLED: 'false',
        },
        { loadDotEnv: false },
      ),
    });
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('valida leitura pública, bloqueios por papel, idempotência, 422, denúncia, ocultação e rate limit 429', async () => {
    const server = app.getHttpServer();

    // 1. Visitante lê Hub e comentários, mas não publica nem acessa moderação
    await request(server).get('/api/v1/hub/discussions').expect(200);
    await request(server).get('/api/v1/articles/como-conferir-uma-ata-com-ia/comments').expect(200);
    await request(server)
      .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
      .send({ body: 'Visitante tentando postar' })
      .expect(401);
    await request(server).get('/api/v1/admin/reports').expect(401);

    // 2. Conta sem e-mail confirmado recebe 403 EMAIL_NOT_VERIFIED
    const unverifiedRes = await request(server)
      .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
      .set('x-test-token', 'token-unverified')
      .send({ body: 'Sem confirmação de email' })
      .expect(403);
    expect(unverifiedRes.body.code).toBe('EMAIL_NOT_VERIFIED');

    // 3. Membro 1 publica raiz com Idempotency-Key + retentativa após queda de rede -> 201 depois 200
    const createdRoot = await request(server)
      .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
      .set('x-test-token', 'token-member-1')
      .set('Idempotency-Key', 'idem-http-root-01')
      .send({ body: 'Onde está o prazo?' })
      .expect(201);
    const rootId = createdRoot.body.id as string;
    expect(createdRoot.body.author).toEqual({
      id: 'usr_member_1',
      displayName: 'Mariana Costa',
    });

    const retryRoot = await request(server)
      .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
      .set('x-test-token', 'token-member-1')
      .set('Idempotency-Key', 'idem-http-root-01')
      .send({ body: 'Onde está o prazo?' })
      .expect(200);
    expect(retryRoot.body.id).toBe(rootId);

    // 4. Membro 2 não pode editar comentário de Membro 1 (403), mas pode responder (201)
    await request(server)
      .patch(`/api/v1/comments/${rootId}`)
      .set('x-test-token', 'token-member-2')
      .send({ body: 'Alteração indevida' })
      .expect(403);

    const replyRes = await request(server)
      .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
      .set('x-test-token', 'token-member-2')
      .send({ parentId: rootId, body: 'Na ata da sexta-feira para Caio.' })
      .expect(201);

    // T1 via HTTP: resposta à resposta retorna 422
    await request(server)
      .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
      .set('x-test-token', 'token-member-1')
      .send({ parentId: replyRes.body.id, body: 'Resposta de segundo nível' })
      .expect(422);

    // 5. Membro 2 denuncia comentário raiz; não acessa fila privada (403)
    const reportRes = await request(server)
      .post(`/api/v1/comments/${rootId}/reports`)
      .set('x-test-token', 'token-member-2')
      .send({ reason: 'spam' })
      .expect(201);

    await request(server)
      .get('/api/v1/admin/reports')
      .set('x-test-token', 'token-member-2')
      .expect(403);

    // 6. Moderador vê a fila privada e oculta a raiz
    const queue = await request(server)
      .get('/api/v1/admin/reports')
      .set('x-test-token', 'token-mod')
      .expect(200);
    expect(queue.body.items).toHaveLength(1);
    expect(queue.body.items[0].reporterDisplayName).toBe('Lucas Almeida');

    await request(server)
      .post(`/api/v1/admin/reports/${reportRes.body.id}/resolve`)
      .set('x-test-token', 'token-mod')
      .send({ action: 'hide', reason: 'Publicidade repetida', version: 1 })
      .expect(200);

    // Conflito com versão antiga -> 409
    await request(server)
      .post(`/api/v1/admin/reports/${reportRes.body.id}/resolve`)
      .set('x-test-token', 'token-mod')
      .send({ action: 'keep', reason: 'Tentativa obsoleta', version: 1 })
      .expect(409);

    // T2 via HTTP: raiz ocultada some texto/autor, resposta permanece legível
    const publicList = await request(server)
      .get('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
      .expect(200);
    expect(publicList.body.visibleCount).toBe(1);
    expect(publicList.body.threads[0].body).toBeNull();
    expect(publicList.body.threads[0].author).toBeNull();
    expect(publicList.body.threads[0].repliesPreview[0].body).toBe(
      'Na ata da sexta-feira para Caio.',
    );

    // Auditoria privada expõe decisão sem replicar corpo nem denunciante
    const audit = await request(server)
      .get('/api/v1/admin/moderation-actions')
      .set('x-test-token', 'token-mod')
      .expect(200);
    expect(audit.body.items).toHaveLength(1);
    expect(JSON.stringify(audit.body.items)).not.toContain('Onde está o prazo?');
    expect(JSON.stringify(audit.body.items)).not.toContain('usr_member_2');

    // T3 via HTTP: 6ª publicação de Membro 2 (já fez 1 resposta -> faltam 4 permitidas, 6ª dá 429)
    for (let i = 2; i <= 5; i += 1) {
      await request(server)
        .post('/api/v1/articles/o-que-muda-com-busca-por-fontes/comments')
        .set('x-test-token', 'token-member-2')
        .send({ body: `Post ${i} dentro do limite.` })
        .expect(201);
    }

    const rateLimited = await request(server)
      .post('/api/v1/articles/o-que-muda-com-busca-por-fontes/comments')
      .set('x-test-token', 'token-member-2')
      .send({ body: 'Sexto post bloqueado no minuto.' })
      .expect(429);
    expect(rateLimited.headers['retry-after']).toBeTruthy();
    expect(rateLimited.body.retryAfterSeconds).toBeGreaterThan(0);
  });
});
