import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { ContentStatus, PrismaClient, UserRole } from '@prisma/client';
import request from 'supertest';
import { runDemoSeed } from '../prisma/seed.js';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import type { AuthSessionResolver } from '../src/modules/identity/application/identity-repository.port.js';
import type { AuthenticatedAccount } from '../src/modules/identity/domain/account.entity.js';
import { InMemoryCommentRateLimiter } from '../src/modules/community/infrastructure/comment-rate-limiter.service.js';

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
    return { jobId: 'db-hub-job', queue: queueName };
  },
};

function resolveTestDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim() || process.env.TEST_DATABASE_URL?.trim();
  if (!url) {
    throw new Error('Defina DATABASE_URL (com sufixo _test) para rodar hub-moderation.db-spec.ts.');
  }
  const dbName = new URL(url).pathname.replace(/^\/+/, '');
  if (!dbName.endsWith('_test') && !dbName.includes('_test_')) {
    throw new Error(`Banco "${dbName}" sem sufixo "_test". Abortando por segurança.`);
  }
  return url;
}

describe('Etapa 14 — Orbyze Hub e Moderação em PostgreSQL real (T1, T2, T3, concorrência e índice parcial)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        "moderation_actions",
        "reports",
        "comments",
        "user_progress",
        "favorites",
        "learning_events",
        "exercise_completions",
        "exercise_starts",
        "attempts",
        "content_embeddings",
        "tool_revisions",
        "guide_exercises",
        "exercise_answer_keys",
        "exercise_revisions",
        "lessons",
        "guide_revisions",
        "concept_edges",
        "concept_revisions",
        "article_revisions",
        "editorial_event_deliveries",
        "editorial_events",
        "editorial_transitions",
        "search_projections",
        "contents",
        "content_revisions",
        "topics",
        "visitor_imports",
        "actors",
        "audit_logs",
        "user_roles",
        "verifications",
        "accounts",
        "sessions",
        "users"
      RESTART IDENTITY CASCADE;
    `);
  });

  it('T1, T2, T3 e regras de integridade no PostgreSQL com concorrência Serializable e índice parcial OPEN', async () => {
    await runDemoSeed(prisma, { nodeEnv: 'test' });

    const accounts: Record<string, AuthenticatedAccount> = {
      m1: {
        id: 'usr_hub_m1',
        displayName: 'Marina Silva',
        email: 'marina@dbtest.local',
        emailVerified: true,
        roles: ['member'],
      },
      m2: {
        id: 'usr_hub_m2',
        displayName: 'RafaelSouza',
        email: 'rafael@dbtest.local',
        emailVerified: true,
        roles: ['member'],
      },
      mod1: {
        id: 'usr_hub_mod1',
        displayName: 'Moderadora Clara',
        email: 'clara@dbtest.local',
        emailVerified: true,
        roles: ['member', 'moderator'],
      },
      mod2: {
        id: 'usr_hub_mod2',
        displayName: 'Moderador Diego',
        email: 'diego@dbtest.local',
        emailVerified: true,
        roles: ['member', 'moderator'],
      },
    };

    for (const acc of Object.values(accounts)) {
      const primaryRole = acc.roles.includes('moderator') ? UserRole.MODERATOR : UserRole.MEMBER;
      await prisma.user.create({
        data: {
          id: acc.id,
          name: acc.displayName,
          email: acc.email,
          emailVerified: true,
          role: primaryRole,
        },
      });
      for (const r of acc.roles) {
        await prisma.userRoleAssignment.create({
          data: {
            userId: acc.id,
            role: r === 'moderator' ? UserRole.MODERATOR : UserRole.MEMBER,
          },
        });
      }
    }

    const sessionResolver: AuthSessionResolver = {
      async resolveFromHeaders(headers) {
        const raw = headers['x-test-token'];
        const token = Array.isArray(raw) ? raw[0] : raw;
        return token ? (accounts[token] ?? null) : null;
      },
    };

    const app: INestApplication = await createApp({
      logger: false,
      env: loadApiEnv(
        {
          NODE_ENV: 'test',
          DATABASE_URL: databaseUrl,
          REDIS_URL: 'redis://127.0.0.1:6379/0',
        },
        { loadDotEnv: false },
      ),
      probes: NOOP_PROBES,
      sessionResolver,
      commentRateLimiter: new InMemoryCommentRateLimiter(),
    });
    await app.listen(0, '127.0.0.1');

    try {
      const address = app.getHttpServer().address() as AddressInfo;
      const base = `http://127.0.0.1:${address.port}`;

      // T1: cria raiz + 4 respostas reais no Postgres
      const rootRes = await request(base)
        .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
        .set('x-test-token', 'm1')
        .set('Idempotency-Key', 'db-idem-root-001')
        .send({ body: 'Comentário raiz no banco real.' })
        .expect(201);
      const rootId = rootRes.body.id as string;

      // Retentativa idempotente no Postgres retorna 200 sem duplicar
      const retryRes = await request(base)
        .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
        .set('x-test-token', 'm1')
        .set('Idempotency-Key', 'db-idem-root-001')
        .send({ body: 'Comentário raiz no banco real.' })
        .expect(200);
      expect(retryRes.body.id).toBe(rootId);

      let firstReplyId = '';
      for (let i = 1; i <= 4; i += 1) {
        const res = await request(base)
          .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
          .set('x-test-token', 'm2')
          .send({ parentId: rootId, body: `Resposta DB ${i}` })
          .expect(201);
        if (i === 1) {
          firstReplyId = res.body.id as string;
        }
      }

      // Prévia com 3 + paginação da 4ª
      const page1 = await request(base)
        .get('/api/v1/articles/como-conferir-uma-ata-com-ia/comments?limit=20')
        .expect(200);
      expect(page1.body.threads[0].repliesPreview).toHaveLength(3);
      expect(page1.body.threads[0].replyCount).toBe(4);
      const repliesPage = await request(base)
        .get(
          `/api/v1/comments/${rootId}/replies?cursor=${encodeURIComponent(page1.body.threads[0].nextRepliesCursor)}`,
        )
        .expect(200);
      expect(repliesPage.body.items).toHaveLength(1);
      expect(repliesPage.body.items[0].body).toBe('Resposta DB 4');

      // Resposta à resposta -> 422
      await request(base)
        .post('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
        .set('x-test-token', 'm1')
        .send({ parentId: firstReplyId, body: 'Bloqueado 2o nivel' })
        .expect(422);

      // Denúncias: 1 aberta por autor + outra pessoa independente; duplicata aberta do mesmo autor -> 409
      const repM2 = await request(base)
        .post(`/api/v1/comments/${rootId}/reports`)
        .set('x-test-token', 'm2')
        .send({ reason: 'spam' })
        .expect(201);
      await request(base)
        .post(`/api/v1/comments/${rootId}/reports`)
        .set('x-test-token', 'm2')
        .send({ reason: 'offensive' })
        .expect(409);
      const repM1 = await request(base)
        .post(`/api/v1/comments/${rootId}/reports`)
        .set('x-test-token', 'm1')
        .send({ reason: 'other' })
        .expect(201);

      // T3 concorrente no PostgreSQL: 2 moderadores decidem ao mesmo tempo sobre a mesma versão
      const [dec1, dec2] = await Promise.all([
        request(base)
          .post(`/api/v1/admin/reports/${repM2.body.id}/resolve`)
          .set('x-test-token', 'mod1')
          .send({ action: 'hide', reason: 'Spam confirmado no banco.', version: 1 }),
        request(base)
          .post(`/api/v1/admin/reports/${repM1.body.id}/resolve`)
          .set('x-test-token', 'mod2')
          .send({ action: 'keep', reason: 'Discordo da denúncia.', version: 1 }),
      ]);
      const statuses = [dec1.status, dec2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      // Se a decisão 'keep' venceu a corrida concorrente, oculta explicitamente com a versão atualizada (v2) para prosseguir com T2
      if (dec2.status === 200) {
        await request(base)
          .post(`/api/v1/admin/comments/${rootId}/moderate`)
          .set('x-test-token', 'mod1')
          .send({
            action: 'hide',
            reason: 'Spam confirmado após corrida concorrente.',
            version: dec2.body.commentVersion,
          })
          .expect(200);
      }

      // T2 no banco real: raiz oculta, 4 respostas continuam públicas, Hub e direto omitem texto/autor
      const afterHide = await request(base)
        .get('/api/v1/articles/como-conferir-uma-ata-com-ia/comments')
        .expect(200);
      expect(afterHide.body.visibleCount).toBe(4);
      expect(afterHide.body.threads[0].body).toBeNull();
      expect(afterHide.body.threads[0].author).toBeNull();
      expect(afterHide.body.threads[0].replyCount).toBe(4);

      const direct = await request(base).get(`/api/v1/comments/${rootId}`).expect(200);
      expect(direct.body.comment.body).toBeNull();
      expect(direct.body.comment.author).toBeNull();

      const hub = await request(base).get('/api/v1/hub/discussions').expect(200);
      const item = hub.body.items.find(
        (d: { articleSlug: string }) => d.articleSlug === 'como-conferir-uma-ata-com-ia',
      );
      expect(item.visibleCommentCount).toBe(4);
      expect(item.latestComment.bodyPreview).not.toContain('Comentário raiz');

      // Restaurar com nova justificativa e permitir nova denúncia posterior (índice parcial OPEN!)
      const modActionRow = await prisma.comment.findUniqueOrThrow({ where: { id: rootId } });
      expect(modActionRow.version).toBe(dec2.status === 200 ? 3 : 2);

      await request(base)
        .post(`/api/v1/admin/comments/${rootId}/moderate`)
        .set('x-test-token', 'mod1')
        .send({
          action: 'restore',
          reason: 'Revisado e restaurado após esclarecimento.',
          version: modActionRow.version,
        })
        .expect(200);

      // Mesma usuária m2 pode denunciar novamente após denúncia anterior ter sido resolvida!
      await request(base)
        .post(`/api/v1/comments/${rootId}/reports`)
        .set('x-test-token', 'm2')
        .send({ reason: 'off_topic' })
        .expect(201);

      // Auditoria de ações existe no banco sem corpo do comentário
      const auditRes = await request(base)
        .get('/api/v1/admin/moderation-actions')
        .set('x-test-token', 'mod2')
        .expect(200);
      expect(auditRes.body.items.length).toBeGreaterThanOrEqual(2);
      expect(JSON.stringify(auditRes.body.items)).not.toContain('Comentário raiz no banco real');

      // Arquivar artigo retira da listagem do Hub
      await prisma.content.update({
        where: { id: rootRes.body.articleId },
        data: { status: ContentStatus.ARCHIVED },
      });
      const hubArchived = await request(base).get('/api/v1/hub/discussions').expect(200);
      expect(
        hubArchived.body.items.some(
          (d: { articleSlug: string }) => d.articleSlug === 'como-conferir-uma-ata-com-ia',
        ),
      ).toBe(false);
    } finally {
      await app.close();
    }
  });
});
