import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { loadApiEnv } from '../src/config/env.js';
import { createApp } from '../src/create-app.js';
import type { HealthProbes } from '../src/health/dependencies.service.js';
import { bootstrapFirstAdmin } from '../src/modules/identity/cli/create-first-admin.js';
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

function resolveTestDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim() || process.env.TEST_DATABASE_URL?.trim();
  if (!url) {
    throw new Error('Defina DATABASE_URL (com sufixo _test) para executar os testes de banco.');
  }
  const dbName = new URL(url).pathname.replace(/^\/+/, '');
  if (!dbName.endsWith('_test') && !dbName.includes('_test_')) {
    throw new Error(`Banco "${dbName}" recusado pela trava de segurança (_test obrigatório).`);
  }
  return url;
}

function extractCookieHeader(setCookies: string[] | string | undefined): string {
  const list = Array.isArray(setCookies) ? setCookies : setCookies ? [setCookies] : [];
  return list
    .map((entry) => entry.split(';')[0]?.trim())
    .filter((pair): pair is string => Boolean(pair && pair.includes('=')))
    .join('; ');
}

function extractTokenFromUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  const token = parsed.searchParams.get('token');
  if (!token) {
    throw new Error(`Token ausente na URL: ${rawUrl}`);
  }
  return token;
}

describe('Contas, sessões, Better Auth e matriz de permissões (PostgreSQL real)', () => {
  const databaseUrl = resolveTestDatabaseUrl();
  let prisma: PrismaClient;
  let app: INestApplication;
  let mailSender: InMemoryMailSender;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    mailSender = new InMemoryMailSender();

    const env = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: process.env.REDIS_KEY_PREFIX ?? 'orbyze:test:auth',
        AUTH_SECRET: 'test_only_auth_secret_with_more_than_32_characters_12345',
        APP_PUBLIC_URL: 'http://127.0.0.1:3000',
        AUTH_BASE_URL: 'http://127.0.0.1:3001',
        AUTH_TRUSTED_ORIGINS: 'http://127.0.0.1:3000,http://localhost:3000,http://127.0.0.1:3001',
        AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS: '2',
        AUTH_RATE_LIMIT_ENABLED: 'true',
        AUTH_RATE_LIMIT_WINDOW_SECONDS: '60',
        AUTH_RATE_LIMIT_MAX: '50',
        AUTH_GOOGLE_ENABLED: 'false',
      },
      { loadDotEnv: false },
    );

    app = await createApp({
      logger: false,
      env,
      probes: NOOP_PROBES,
      mailSender,
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(() => {
    mailSender.clear();
  });

  it('oculta Google por padrão na configuração pública de autenticação', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/auth/config').expect(200);
    expect(res.body).toEqual({
      googleEnabled: false,
      verificationResendCooldownSeconds: 2,
    });
  });

  it('T1 + cookies seguros + preservação do cookie visitante: cadastro, confirmação única, segunda abertura rejeitada e logout revogado', async () => {
    const email = `t1_${Date.now()}@exemplo.orbyze.invalid`;
    const password = 'SenhaForte!2026';

    // Tentativa de autoelevação já no cadastro público deve ser ignorada
    const signUpRes = await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', 'orbyze_visitor_id=vis_preservado_123')
      .send({
        name: 'Leitora T1',
        email,
        password,
        role: 'ADMIN',
        roles: ['admin', 'editor'],
        emailVerified: true,
      })
      .expect(200);

    const setCookies = signUpRes.headers['set-cookie'] as string[] | undefined;
    expect(Array.isArray(setCookies)).toBe(true);
    const sessionSetCookie = (setCookies ?? []).find((c) => c.includes('orbyze.session_token='));
    expect(sessionSetCookie).toBeDefined();
    expect(sessionSetCookie).toContain('HttpOnly');
    expect(sessionSetCookie?.toLowerCase()).toContain('samesite=lax');
    // Não deve limpar ou sobrescrever o cookie visitante
    expect((setCookies ?? []).some((c) => c.startsWith('orbyze_visitor_id='))).toBe(false);

    const sessionCookie = extractCookieHeader(setCookies);

    // Perfil imediatamente após cadastro: apenas member e emailVerified=false
    const meBefore = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Cookie', sessionCookie)
      .expect(200);

    expect(meBefore.body.displayName).toBe('Leitora T1');
    expect(meBefore.body.roles).toEqual(['member']);
    expect(meBefore.body.emailVerified).toBe(false);
    expect(meBefore.body.emailMasked).toMatch(/^t\*\*\*.*@exemplo\.orbyze\.invalid$/);

    // E-mail de verificação capturado
    const verificationMail = mailSender.sentMessages.find(
      (m) => m.to === email && m.meta?.kind === 'verification',
    );
    expect(verificationMail).toBeDefined();
    const token = extractTokenFromUrl(verificationMail!.meta!.actionUrl);

    // Reenvio imediato bloqueado pelo intervalo configurável
    await request(app.getHttpServer())
      .post('/api/auth/send-verification-email')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', sessionCookie)
      .send({ email })
      .expect(429);

    const userCountBefore = await prisma.user.count({ where: { email } });
    expect(userCountBefore).toBe(1);

    // 1ª abertura do link de confirmação -> sucesso
    await request(app.getHttpServer())
      .get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .expect(200);

    const meAfterVerify = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Cookie', sessionCookie)
      .expect(200);
    expect(meAfterVerify.body.emailVerified).toBe(true);

    // 2ª abertura do mesmo link -> falha (link inválido ou já utilizado) sem criar conta nova
    const secondOpen = await request(app.getHttpServer())
      .get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .expect(400);
    expect(secondOpen.body.code).toBe('TOKEN_ALREADY_USED');

    const userCountAfter = await prisma.user.count({ where: { email } });
    expect(userCountAfter).toBe(1);

    // Logout revoga sessão no servidor
    await request(app.getHttpServer())
      .post('/api/auth/sign-out')
      .set('Origin', 'http://127.0.0.1:3000')
      .set('Cookie', sessionCookie)
      .send({})
      .expect(200);

    // Mesmo cookie após logout -> 401
    await request(app.getHttpServer()).get('/api/v1/me').set('Cookie', sessionCookie).expect(401);
  });

  it('recuperação de senha não revela existência da conta, usa token único com validade limitada e revoga sessões anteriores', async () => {
    const email = `reset_${Date.now()}@exemplo.orbyze.invalid`;
    const initialPassword = 'SenhaInicial!2026';
    const newPassword = 'NovaSenhaSegura!2026';

    const signUpRes = await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ name: 'Conta Reset', email, password: initialPassword })
      .expect(200);
    const session1 = extractCookieHeader(signUpRes.headers['set-cookie']);

    const signInRes = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ email, password: initialPassword })
      .expect(200);
    const session2 = extractCookieHeader(signInRes.headers['set-cookie']);

    mailSender.clear();

    // Comparação entre endereço conhecido e desconhecido: mesma resposta HTTP e mensagem
    const knownRes = await request(app.getHttpServer())
      .post('/api/auth/request-password-reset')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ email, redirectTo: '/redefinir-senha' })
      .expect(200);

    const unknownRes = await request(app.getHttpServer())
      .post('/api/auth/request-password-reset')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ email: 'nao-existe@exemplo.orbyze.invalid', redirectTo: '/redefinir-senha' })
      .expect(200);

    expect(knownRes.body).toEqual(unknownRes.body);
    expect(mailSender.sentMessages).toHaveLength(1);
    expect(mailSender.sentMessages[0]?.to).toBe(email);

    const resetToken = extractTokenFromUrl(mailSender.sentMessages[0]!.meta!.actionUrl);

    // Simula token expirado com outra solicitação e expiração forçada no banco
    const expiredEmailRes = await request(app.getHttpServer())
      .post('/api/auth/request-password-reset')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ email, redirectTo: '/redefinir-senha' })
      .expect(200);
    expect(expiredEmailRes.status).toBe(200);
    const expiredToken = extractTokenFromUrl(mailSender.sentMessages[1]!.meta!.actionUrl);

    await prisma.verification.updateMany({
      where: { identifier: `reset-password:${expiredToken}` },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ token: expiredToken, newPassword })
      .expect(400);

    // Redefinição válida com o primeiro token
    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ token: resetToken, newPassword })
      .expect(200);

    // Reutilização do mesmo token deve falhar (uso único)
    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ token: resetToken, newPassword: 'OutraSenha!2026' })
      .expect(400);

    // Todas as sessões anteriores devem estar revogadas
    await request(app.getHttpServer()).get('/api/v1/me').set('Cookie', session1).expect(401);
    await request(app.getHttpServer()).get('/api/v1/me').set('Cookie', session2).expect(401);

    // Login com nova senha funciona
    const loginNewRes = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ email, password: newPassword })
      .expect(200);
    const freshCookie = extractCookieHeader(loginNewRes.headers['set-cookie']);
    await request(app.getHttpServer()).get('/api/v1/me').set('Cookie', freshCookie).expect(200);
  });

  it('T3 + matriz completa + CSRF + isolamento entre duas contas + proteção ao último admin e auditoria', async () => {
    const uniqueSuffix = Date.now();
    const adminEmail = `admin_${uniqueSuffix}@exemplo.orbyze.invalid`;
    const adminPassword = 'AdminPasswordSegura!2026';

    // Bootstrap seguro do primeiro administrador (sem senha padrão)
    await expect(
      bootstrapFirstAdmin({
        email: adminEmail,
        name: 'Admin Inicial',
        password: 'curta',
        prisma,
      }),
    ).rejects.toThrow(/mínimo 10 caracteres/i);

    const existingAdmins = await prisma.userRoleAssignment.count({ where: { role: 'ADMIN' } });
    const bootstrapped = await bootstrapFirstAdmin({
      email: adminEmail,
      name: 'Admin Inicial',
      password: adminPassword,
      promoteExisting: existingAdmins > 0,
      prisma,
    });
    expect(bootstrapped.roles).toEqual(['member', 'admin']);

    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ email: adminEmail, password: adminPassword })
      .expect(200);
    const adminCookie = extractCookieHeader(adminLogin.headers['set-cookie']);

    // Cria conta A e conta B para validar isolamento + matriz
    const emailA = `conta_a_${uniqueSuffix}@exemplo.orbyze.invalid`;
    const emailB = `conta_b_${uniqueSuffix}@exemplo.orbyze.invalid`;

    const signUpA = await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ name: 'Conta A Inicial', email: emailA, password: 'SenhaContaA!2026' })
      .expect(200);
    const cookieA = extractCookieHeader(signUpA.headers['set-cookie']);
    const userAId = signUpA.body.user.id as string;

    const signUpB = await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ name: 'Conta B Inicial', email: emailB, password: 'SenhaContaB!2026' })
      .expect(200);
    const cookieB = extractCookieHeader(signUpB.headers['set-cookie']);

    // 1. Sem sessão -> 401 em toda a matriz
    await request(app.getHttpServer()).get('/api/v1/me').expect(401);
    await request(app.getHttpServer()).patch('/api/v1/me').send({ displayName: 'X' }).expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/admin/articles')
      .send({ title: 'Teste', slug: 'teste-401' })
      .expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/reports').expect(401);
    await request(app.getHttpServer())
      .put(`/api/v1/admin/users/${userAId}/roles`)
      .send({ roles: ['member'] })
      .expect(401);

    // 2. CSRF bloqueia escrita com origem não confiável
    await request(app.getHttpServer())
      .patch('/api/v1/me')
      .set('Cookie', cookieA)
      .set('Origin', 'https://malicioso.example')
      .send({ displayName: 'Bloqueado' })
      .expect(403);

    // 3. Conta A tenta autoelevação via PATCH /api/v1/me -> displayName muda, roles permanecem ['member']
    const patchARes = await request(app.getHttpServer())
      .patch('/api/v1/me')
      .set('Cookie', cookieA)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({
        displayName: 'Conta A Atualizada',
        roles: ['admin', 'editor'],
        role: 'ADMIN',
      })
      .expect(200);
    expect(patchARes.body.displayName).toBe('Conta A Atualizada');
    expect(patchARes.body.roles).toEqual(['member']);

    // Isolamento: Conta B permanece intacta
    const meBRes = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Cookie', cookieB)
      .expect(200);
    expect(meBRes.body.displayName).toBe('Conta B Inicial');
    expect(meBRes.body.roles).toEqual(['member']);

    // Entrada inválida -> 400
    await request(app.getHttpServer())
      .patch('/api/v1/me')
      .set('Cookie', cookieA)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ displayName: 'X' })
      .expect(400);

    // 4. Membro comum sem papéis administrativos -> 403 em todas rotas admin
    await request(app.getHttpServer())
      .post('/api/v1/admin/articles')
      .set('Cookie', cookieA)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ title: 'Artigo Negado', slug: `negado-${uniqueSuffix}` })
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/reports')
      .set('Cookie', cookieA)
      .expect(403);
    await request(app.getHttpServer())
      .put(`/api/v1/admin/users/${userAId}/roles`)
      .set('Cookie', cookieA)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ roles: ['member', 'admin'] })
      .expect(403);

    // 5. Admin concede papel editor à Conta A (ainda sem e-mail confirmado) -> auditoria gravada
    const grantEditorRes = await request(app.getHttpServer())
      .put(`/api/v1/admin/users/${userAId}/roles`)
      .set('Cookie', adminCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ roles: ['member', 'editor'] })
      .expect(200);

    expect(grantEditorRes.body.roles).toEqual(['member', 'editor']);
    expect(grantEditorRes.body.audit).toMatchObject({
      actorUserId: bootstrapped.userId,
      targetUserId: userAId,
      action: 'USER_ROLES_REPLACED',
      previousRoles: ['member'],
      newRoles: ['member', 'editor'],
    });
    expect(JSON.stringify(grantEditorRes.body.audit)).not.toContain('session_token');

    // Conta A com papel editor mas e-mail NÃO confirmado -> 403 EMAIL_NOT_VERIFIED
    const unverifiedDraftRes = await request(app.getHttpServer())
      .post('/api/v1/admin/articles')
      .set('Cookie', cookieA)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ title: 'Sem Verificacao', slug: `unverified-${uniqueSuffix}` })
      .expect(403);
    expect(unverifiedDraftRes.body.code).toBe('EMAIL_NOT_VERIFIED');

    // Confirma e-mail da Conta A usando o link capturado
    const verifyMailA = mailSender.sentMessages.find(
      (m) => m.to === emailA && m.meta?.kind === 'verification',
    );
    const tokenA = extractTokenFromUrl(verifyMailA!.meta!.actionUrl);
    await request(app.getHttpServer())
      .get(`/api/auth/verify-email?token=${encodeURIComponent(tokenA)}`)
      .expect(200);

    // Agora Conta A (mesma sessão!) cria rascunho -> 201
    const draftRes = await request(app.getHttpServer())
      .post('/api/v1/admin/articles')
      .set('Cookie', cookieA)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({
        title: 'Rascunho autorizado na etapa 05',
        slug: `rascunho-e05-${uniqueSuffix}`,
        summary: 'Resumo de teste.',
      })
      .expect(201);
    expect(draftRes.body.status).toBe('DRAFT');

    // T3: Admin retira o papel editor da Conta A -> PRÓXIMA chamada na MESMA sessão falha com 403!
    await request(app.getHttpServer())
      .put(`/api/v1/admin/users/${userAId}/roles`)
      .set('Cookie', adminCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ roles: ['member'] })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/admin/articles')
      .set('Cookie', cookieA)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ title: 'Bloqueado apos revogacao', slug: `revogado-${uniqueSuffix}` })
      .expect(403);

    // 6. Admin concede moderator à Conta A -> GET /api/v1/admin/reports passa (200)
    await request(app.getHttpServer())
      .put(`/api/v1/admin/users/${userAId}/roles`)
      .set('Cookie', adminCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ roles: ['member', 'moderator'] })
      .expect(200);

    const reportsRes = await request(app.getHttpServer())
      .get('/api/v1/admin/reports')
      .set('Cookie', cookieA)
      .expect(200);
    expect(Array.isArray(reportsRes.body.items)).toBe(true);

    // 7. Entrada inválida em PUT roles -> 400
    await request(app.getHttpServer())
      .put(`/api/v1/admin/users/${userAId}/roles`)
      .set('Cookie', adminCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ roles: ['superadmin'] })
      .expect(400);

    // 8. Impede remoção do último administrador em checagem transacional -> 409
    // Garante que apenas o admin atual possua papel ADMIN nesta base de teste
    await prisma.userRoleAssignment.deleteMany({
      where: { role: 'ADMIN', userId: { not: bootstrapped.userId } },
    });

    const removeLastAdminRes = await request(app.getHttpServer())
      .put(`/api/v1/admin/users/${bootstrapped.userId}/roles`)
      .set('Cookie', adminCookie)
      .set('Origin', 'http://127.0.0.1:3000')
      .send({ roles: ['member'] })
      .expect(409);
    expect(removeLastAdminRes.body.code).toBe('LAST_ADMIN_REQUIRED');
  });

  it('limita tentativas excessivas de autenticação retornando 429', async () => {
    const rateLimitedEnv = loadApiEnv(
      {
        NODE_ENV: 'test',
        DATABASE_URL: databaseUrl,
        REDIS_URL: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379/0',
        REDIS_KEY_PREFIX: 'orbyze:test:ratelimit',
        AUTH_SECRET: 'test_only_auth_secret_with_more_than_32_characters_12345',
        AUTH_RATE_LIMIT_ENABLED: 'true',
        AUTH_RATE_LIMIT_WINDOW_SECONDS: '60',
        AUTH_RATE_LIMIT_MAX: '3',
      },
      { loadDotEnv: false },
    );

    const limitedApp = await createApp({
      logger: false,
      env: rateLimitedEnv,
      probes: NOOP_PROBES,
      mailSender: new InMemoryMailSender(),
    });
    await limitedApp.init();

    try {
      const targetIp = '198.51.100.42';
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const res = await request(limitedApp.getHttpServer())
          .post('/api/auth/sign-in/email')
          .set('Origin', 'http://127.0.0.1:3000')
          .set('X-Forwarded-For', targetIp)
          .send({ email: 'inexistente@exemplo.orbyze.invalid', password: 'SenhaInvalida!123' });
        expect(res.status).toBe(401);
      }

      const blockedRes = await request(limitedApp.getHttpServer())
        .post('/api/auth/sign-in/email')
        .set('Origin', 'http://127.0.0.1:3000')
        .set('X-Forwarded-For', targetIp)
        .send({ email: 'inexistente@exemplo.orbyze.invalid', password: 'SenhaInvalida!123' });
      expect(blockedRes.status).toBe(429);
    } finally {
      await limitedApp.close();
    }
  });
});
