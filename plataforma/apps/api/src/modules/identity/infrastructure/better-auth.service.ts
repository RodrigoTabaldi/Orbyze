import crypto from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import { Inject, Injectable } from '@nestjs/common';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { fromNodeHeaders } from 'better-auth/node';
import type { ApiEnv } from '../../../config/env.js';
import { RedisCacheService } from '../../../common/cache/redis-cache.service.js';
import { PrismaService } from '../../../database/prisma.service.js';
import {
  IDENTITY_REPOSITORY_TOKEN,
  MAIL_SENDER_TOKEN,
  type AuthSessionResolver,
  type IdentityRepository,
  type MailSender,
} from '../application/identity-repository.port.js';
import type { AuthenticatedAccount } from '../domain/account.entity.js';

export const API_ENV_TOKEN = Symbol('API_ENV_TOKEN');

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function buildVerificationEmailContent(params: {
  displayName: string;
  verifyUrl: string;
  expiresMinutes: number;
}): { subject: string; text: string; html: string } {
  const safeName = params.displayName || 'pessoa leitora';
  const subject = 'Orbyze — Confirme seu endereço de e-mail';
  const text = [
    `Olá, ${safeName}.`,
    '',
    'Para confirmar seu endereço de e-mail na Orbyze, acesse o link de uso único abaixo:',
    params.verifyUrl,
    '',
    `Este link expira em ${params.expiresMinutes} minutos.`,
    'Enquanto aguarda, você pode continuar lendo e praticando livremente.',
    '',
    'Se você não criou esta conta, ignore esta mensagem.',
  ].join('\n');

  const html = `
    <div style="font-family:'Liberation Sans',Arial,sans-serif;color:#000000;background:#FFFFFF;padding:24px;max-width:560px;margin:0 auto;border:1px solid #000000;">
      <p style="font-family:'Source Code Pro',monospace;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#595959;margin:0 0 12px 0;">ORBYZE / CONFIRMAÇÃO DE CONTA</p>
      <h1 style="font-size:24px;margin:0 0 16px 0;">Confirme seu endereço de e-mail</h1>
      <p style="font-size:16px;line-height:1.6;margin:0 0 16px 0;">Olá, ${escapeHtml(safeName)}. Clique no botão abaixo para confirmar sua conta na Orbyze. Este link é de uso único e expira em ${params.expiresMinutes} minutos.</p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(params.verifyUrl)}" style="display:inline-block;background:#000000;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 20px;">Confirmar e-mail</a>
      </p>
      <p style="font-size:13px;color:#595959;word-break:break-all;">Se preferir, copie o endereço: ${escapeHtml(params.verifyUrl)}</p>
    </div>
  `.trim();

  return { subject, text, html };
}

function buildResetPasswordEmailContent(params: {
  displayName: string;
  resetUrl: string;
  expiresMinutes: number;
}): { subject: string; text: string; html: string } {
  const safeName = params.displayName || 'pessoa leitora';
  const subject = 'Orbyze — Redefinição de senha';
  const text = [
    `Olá, ${safeName}.`,
    '',
    'Recebemos um pedido para redefinir a senha da sua conta Orbyze.',
    'Use o link de uso único abaixo para escolher uma nova senha:',
    params.resetUrl,
    '',
    `Este link expira em ${params.expiresMinutes} minutos e encerra suas sessões anteriores após a troca.`,
    'Se você não solicitou a redefinição, ignore este e-mail.',
  ].join('\n');

  const html = `
    <div style="font-family:'Liberation Sans',Arial,sans-serif;color:#000000;background:#FFFFFF;padding:24px;max-width:560px;margin:0 auto;border:1px solid #000000;">
      <p style="font-family:'Source Code Pro',monospace;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#595959;margin:0 0 12px 0;">ORBYZE / RECUPERAÇÃO DE ACESSO</p>
      <h1 style="font-size:24px;margin:0 0 16px 0;">Redefina sua senha</h1>
      <p style="font-size:16px;line-height:1.6;margin:0 0 16px 0;">Olá, ${escapeHtml(safeName)}. Este link é de uso único, expira em ${params.expiresMinutes} minutos e revoga sessões anteriores após a redefinição.</p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(params.resetUrl)}" style="display:inline-block;background:#000000;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 20px;">Redefinir senha</a>
      </p>
      <p style="font-size:13px;color:#595959;word-break:break-all;">Se preferir, copie o endereço: ${escapeHtml(params.resetUrl)}</p>
    </div>
  `.trim();

  return { subject, text, html };
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createOrbyzeBetterAuth(params: {
  prisma: PrismaService;
  env: ApiEnv;
  mailSender: MailSender;
  identityRepository: IdentityRepository;
  resendTimestamps: Map<string, number>;
}) {
  const { prisma, env, mailSender, identityRepository, resendTimestamps } = params;
  const appPublicUrl = env.APP_PUBLIC_URL.replace(/\/+$/, '');
  const authBaseUrl = env.AUTH_BASE_URL.replace(/\/+$/, '');
  const isProduction = env.NODE_ENV === 'production';

  const socialProviders =
    env.AUTH_GOOGLE_ENABLED && env.AUTH_GOOGLE_CLIENT_ID && env.AUTH_GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.AUTH_GOOGLE_CLIENT_ID,
            clientSecret: env.AUTH_GOOGLE_CLIENT_SECRET,
          },
        }
      : undefined;

  return betterAuth({
    appName: 'Orbyze',
    baseURL: authBaseUrl,
    basePath: '/api/auth',
    secret: env.AUTH_SECRET,
    trustedOrigins: [...env.AUTH_TRUSTED_ORIGINS],
    database: prismaAdapter(prisma, {
      provider: 'postgresql',
    }),
    socialProviders,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      autoSignIn: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: env.AUTH_RESET_TOKEN_TTL_SECONDS,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        const resetUrl = `${appPublicUrl}/redefinir-senha?token=${encodeURIComponent(token)}`;
        const expiresMinutes = Math.max(1, Math.round(env.AUTH_RESET_TOKEN_TTL_SECONDS / 60));
        const content = buildResetPasswordEmailContent({
          displayName: user.name,
          resetUrl,
          expiresMinutes,
        });
        await mailSender.send({
          to: user.email,
          subject: content.subject,
          text: content.text,
          html: content.html,
          meta: {
            kind: 'password_reset',
            actionUrl: resetUrl,
          },
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: env.AUTH_VERIFICATION_TOKEN_TTL_SECONDS,
      sendVerificationEmail: async ({ user, token }) => {
        const verifyUrl = `${appPublicUrl}/conta/verificar-email?token=${encodeURIComponent(token)}`;
        const expiresMinutes = Math.max(
          1,
          Math.round(env.AUTH_VERIFICATION_TOKEN_TTL_SECONDS / 60),
        );
        const content = buildVerificationEmailContent({
          displayName: user.name,
          verifyUrl,
          expiresMinutes,
        });
        resendTimestamps.set(user.email.trim().toLowerCase(), Date.now());
        await mailSender.send({
          to: user.email,
          subject: content.subject,
          text: content.text,
          html: content.html,
          meta: {
            kind: 'verification',
            actionUrl: verifyUrl,
          },
        });
      },
      afterEmailVerification: async (user, request) => {
        if (!request) {
          return;
        }
        try {
          const reqUrl = new URL(request.url);
          const rawToken = reqUrl.searchParams.get('token');
          if (!rawToken) {
            return;
          }
          const usedIdentifier = `email-verify-used:${hashToken(rawToken)}`;
          await prisma.verification.upsert({
            where: { id: usedIdentifier },
            create: {
              id: usedIdentifier,
              identifier: usedIdentifier,
              value: user.id,
              expiresAt: new Date(
                Date.now() + Math.max(env.AUTH_VERIFICATION_TOKEN_TTL_SECONDS, 3600) * 1000,
              ),
            },
            update: {
              value: user.id,
            },
          });
        } catch {
          // Melhor esforço na marcação idempotente do token já verificado.
        }
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await identityRepository.ensureDefaultMemberSetup(user.id);
          },
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // 1. Cadastro público nunca escolhe privilégios nem marca e-mail como verificado.
        if (ctx.path === '/sign-up/email' && ctx.body && typeof ctx.body === 'object') {
          const sanitizedBody = { ...(ctx.body as Record<string, unknown>) };
          delete sanitizedBody.role;
          delete sanitizedBody.roles;
          delete sanitizedBody.emailVerified;
          ctx.body = sanitizedBody;
        }

        // 2. Garante uso único rigoroso no link de confirmação de e-mail (T1).
        if (ctx.path === '/verify-email') {
          const rawToken =
            ctx.query && typeof ctx.query.token === 'string' ? ctx.query.token : null;
          if (rawToken) {
            const usedIdentifier = `email-verify-used:${hashToken(rawToken)}`;
            const alreadyUsed = await prisma.verification.findUnique({
              where: { id: usedIdentifier },
              select: { id: true },
            });
            if (alreadyUsed) {
              throw new APIError('BAD_REQUEST', {
                code: 'TOKEN_ALREADY_USED',
                message: 'Link inválido ou já utilizado.',
              });
            }
          }
        }

        // 3. Intervalo configurável de reenvio da confirmação de e-mail.
        if (
          ctx.path === '/send-verification-email' &&
          env.AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS > 0 &&
          ctx.body &&
          typeof ctx.body === 'object' &&
          typeof (ctx.body as { email?: unknown }).email === 'string'
        ) {
          const normalizedEmail = (ctx.body as { email: string }).email.trim().toLowerCase();
          const lastSentAt = resendTimestamps.get(normalizedEmail);
          if (lastSentAt !== undefined) {
            const elapsedSeconds = (Date.now() - lastSentAt) / 1000;
            const remainingSeconds = Math.ceil(
              env.AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS - elapsedSeconds,
            );
            if (remainingSeconds > 0) {
              throw new APIError('TOO_MANY_REQUESTS', {
                code: 'RESEND_COOLDOWN',
                message: `Aguarde ${remainingSeconds} segundo(s) antes de solicitar um novo e-mail de confirmação.`,
              });
            }
          }
        }
      }),
    },
    rateLimit: {
      enabled: env.AUTH_RATE_LIMIT_ENABLED,
      window: env.AUTH_RATE_LIMIT_WINDOW_SECONDS,
      max: env.AUTH_RATE_LIMIT_MAX,
      storage: 'memory',
      customRules: {
        '/sign-in/email': {
          window: env.AUTH_RATE_LIMIT_WINDOW_SECONDS,
          max: env.AUTH_RATE_LIMIT_MAX,
        },
        '/sign-up/email': {
          window: env.AUTH_RATE_LIMIT_WINDOW_SECONDS,
          max: env.AUTH_RATE_LIMIT_MAX,
        },
        '/request-password-reset': {
          window: env.AUTH_RATE_LIMIT_WINDOW_SECONDS,
          max: env.AUTH_RATE_LIMIT_MAX,
        },
        '/send-verification-email': {
          window: env.AUTH_RATE_LIMIT_WINDOW_SECONDS,
          max: env.AUTH_RATE_LIMIT_MAX,
        },
      },
    },
    advanced: {
      cookiePrefix: 'orbyze',
      useSecureCookies: isProduction,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduction,
        path: '/',
      },
      database: {
        validateSchema: false,
      },
    },
  });
}

@Injectable()
export class BetterAuthService implements AuthSessionResolver {
  readonly auth: ReturnType<typeof createOrbyzeBetterAuth>;
  private readonly resendTimestamps = new Map<string, number>();
  private readonly sessionCache: RedisCacheService;

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(API_ENV_TOKEN)
    private readonly env: ApiEnv,
    @Inject(MAIL_SENDER_TOKEN)
    private readonly mailSender: MailSender,
    @Inject(IDENTITY_REPOSITORY_TOKEN)
    private readonly identityRepository: IdentityRepository,
  ) {
    this.sessionCache = new RedisCacheService({
      enabled: this.env.CACHE_ENABLED && this.env.NODE_ENV !== 'test',
      redisUrl: this.env.REDIS_URL,
      keyPrefix: `${this.env.REDIS_KEY_PREFIX}:auth`,
      defaultTtlSeconds: 15,
    });
    this.auth = createOrbyzeBetterAuth({
      prisma: this.prisma,
      env: this.env,
      mailSender: this.mailSender,
      identityRepository: this.identityRepository,
      resendTimestamps: this.resendTimestamps,
    });
  }

  getPublicAuthConfig(): {
    googleEnabled: boolean;
    verificationResendCooldownSeconds: number;
  } {
    return {
      googleEnabled: Boolean(
        this.env.AUTH_GOOGLE_ENABLED &&
        this.env.AUTH_GOOGLE_CLIENT_ID &&
        this.env.AUTH_GOOGLE_CLIENT_SECRET,
      ),
      verificationResendCooldownSeconds: this.env.AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS,
    };
  }

  async resolveFromHeaders(
    headers: Record<string, string | string[] | undefined>,
  ): Promise<AuthenticatedAccount | null> {
    const cookieHeader = headers.cookie ?? headers.Cookie;
    if (!cookieHeader || (typeof cookieHeader === 'string' && cookieHeader.trim().length === 0)) {
      return null;
    }

    const rawCookie = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
    if (!rawCookie.includes('session_token')) {
      return null;
    }

    const cacheKey = `session:${hashToken(rawCookie)}`;
    const { value } = await this.sessionCache.getOrComputeJson<AuthenticatedAccount | null>(
      cacheKey,
      async () => {
        const sessionResult = await this.auth.api.getSession({
          headers: fromNodeHeaders(headers as IncomingHttpHeaders),
        });

        if (!sessionResult?.user?.id) {
          return null;
        }

        return this.identityRepository.findAccountById(sessionResult.user.id);
      },
      15,
      (val) => val !== null,
    );

    return value;
  }
}
