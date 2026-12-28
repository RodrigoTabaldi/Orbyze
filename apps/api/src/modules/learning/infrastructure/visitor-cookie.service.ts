import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ActorKind } from '@prisma/client';
import type { ApiEnv } from '../../../config/env.js';
import { PrismaService } from '../../../database/prisma.service.js';
import {
  AUTH_SESSION_RESOLVER_TOKEN,
  type AuthSessionResolver,
} from '../../identity/application/identity-repository.port.js';
import type { ResolvedLearningActor } from '../domain/exercise.entity.js';

export const LEARNING_ENV_TOKEN = Symbol('LEARNING_ENV_TOKEN');

export const VISITOR_COOKIE_NAME = 'orbyze_visitor_id';
const DEFAULT_VISITOR_RETENTION_DAYS = 30;
const TOKEN_HEX_PATTERN = /^[a-f0-9]{32}$/;

function parseCookies(cookieHeader: string | string[] | undefined): Record<string, string> {
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : (cookieHeader ?? '');
  const result: Record<string, string> = {};
  if (!raw) {
    return result;
  }

  for (const part of raw.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function hashVisitorToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signVisitorToken(rawToken: string, secret: string): string {
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`orbyze-visitor:v1:${rawToken}`)
    .digest('base64url');
  return `v1.${rawToken}.${sig}`;
}

export function verifySignedVisitorToken(
  cookieValue: string | undefined,
  secret: string,
): string | null {
  if (!cookieValue || typeof cookieValue !== 'string') {
    return null;
  }
  const parts = cookieValue.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    return null;
  }
  const [, rawToken, providedSig] = parts;
  if (!rawToken || !providedSig || !TOKEN_HEX_PATTERN.test(rawToken)) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`orbyze-visitor:v1:${rawToken}`)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }
  return rawToken;
}

export interface ActorResolutionResponseLike {
  setHeader(name: string, value: string | string[]): void;
  getHeader?(name: string): string | string[] | number | undefined;
}

@Injectable()
export class LearningActorService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(LEARNING_ENV_TOKEN)
    private readonly env: ApiEnv,
    @Inject(AUTH_SESSION_RESOLVER_TOKEN)
    private readonly sessionResolver: AuthSessionResolver,
  ) {}

  private getRetentionDays(): number {
    return this.env.VISITOR_RETENTION_DAYS ?? DEFAULT_VISITOR_RETENTION_DAYS;
  }

  private getMaxAgeSeconds(): number {
    return this.getRetentionDays() * 24 * 60 * 60;
  }

  private buildExpiresAt(now: Date = new Date()): Date {
    return new Date(now.getTime() + this.getMaxAgeSeconds() * 1000);
  }

  private appendSetCookie(response: ActorResolutionResponseLike, rawToken: string): void {
    const signedValue = signVisitorToken(rawToken, this.env.AUTH_SECRET);
    const isProduction = this.env.NODE_ENV === 'production';
    const cookieParts = [
      `${VISITOR_COOKIE_NAME}=${encodeURIComponent(signedValue)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${this.getMaxAgeSeconds()}`,
    ];
    if (isProduction) {
      cookieParts.push('Secure');
    }
    const serialized = cookieParts.join('; ');
    const existingSetCookie = response.getHeader?.('Set-Cookie');
    if (Array.isArray(existingSetCookie)) {
      response.setHeader('Set-Cookie', [...existingSetCookie, serialized]);
    } else if (typeof existingSetCookie === 'string') {
      response.setHeader('Set-Cookie', [existingSetCookie, serialized]);
    } else {
      response.setHeader('Set-Cookie', serialized);
    }
  }

  async resolveVisitorActorFromCookieOnly(
    headers: Record<string, string | string[] | undefined>,
  ): Promise<{ actorId: string } | null> {
    const cookies = parseCookies(headers.cookie ?? headers.Cookie);
    const verifiedToken = verifySignedVisitorToken(
      cookies[VISITOR_COOKIE_NAME],
      this.env.AUTH_SECRET,
    );
    if (!verifiedToken) {
      return null;
    }

    const tokenHash = hashVisitorToken(verifiedToken);
    const now = new Date();
    const existing = await this.prisma.actor.findUnique({
      where: { visitorTokenHash: tokenHash },
      select: { id: true, kind: true, expiresAt: true },
    });

    if (!existing || existing.kind !== ActorKind.VISITOR) {
      return null;
    }
    if (existing.expiresAt && existing.expiresAt <= now) {
      return null;
    }

    return { actorId: existing.id };
  }

  rotateVisitorCookie(response: ActorResolutionResponseLike): void {
    const newRawToken = crypto.randomBytes(16).toString('hex');
    this.appendSetCookie(response, newRawToken);
  }

  async resolveActor(params: {
    headers: Record<string, string | string[] | undefined>;
    response?: ActorResolutionResponseLike;
    createIfMissing: boolean;
  }): Promise<ResolvedLearningActor | null> {
    const now = new Date();
    // 1. Se houver conta autenticada, usa/garante Actor(kind: ACCOUNT) sem apagar eventual cookie visitante
    const account = await this.sessionResolver.resolveFromHeaders(params.headers);
    if (account) {
      const existing = await this.prisma.actor.findUnique({
        where: { userId: account.id },
        select: { id: true },
      });
      if (existing) {
        await this.prisma.actor.update({
          where: { id: existing.id },
          data: { lastActiveAt: now },
        });
        return { actorId: existing.id, kind: 'ACCOUNT', userId: account.id };
      }
      if (!params.createIfMissing) {
        return null;
      }
      const created = await this.prisma.actor.upsert({
        where: { userId: account.id },
        create: {
          id: `act_acc_${crypto.randomUUID().replace(/-/g, '')}`,
          kind: ActorKind.ACCOUNT,
          userId: account.id,
          lastActiveAt: now,
        },
        update: { lastActiveAt: now },
        select: { id: true },
      });
      return { actorId: created.id, kind: 'ACCOUNT', userId: account.id };
    }

    // 2. Visitante: verifica cookie assinado pelo servidor
    const cookies = parseCookies(params.headers.cookie ?? params.headers.Cookie);
    const verifiedToken = verifySignedVisitorToken(
      cookies[VISITOR_COOKIE_NAME],
      this.env.AUTH_SECRET,
    );

    if (verifiedToken) {
      const tokenHash = hashVisitorToken(verifiedToken);
      const existing = await this.prisma.actor.findUnique({
        where: { visitorTokenHash: tokenHash },
        select: { id: true, expiresAt: true },
      });
      if (existing && (!existing.expiresAt || existing.expiresAt > now)) {
        const nextExpiresAt = this.buildExpiresAt(now);
        await this.prisma.actor.update({
          where: { id: existing.id },
          data: { lastActiveAt: now, expiresAt: nextExpiresAt },
        });
        return { actorId: existing.id, kind: 'VISITOR', userId: null };
      }
      if (!existing && params.createIfMissing) {
        const created = await this.prisma.actor.upsert({
          where: { visitorTokenHash: tokenHash },
          create: {
            id: `act_vis_${crypto.randomUUID().replace(/-/g, '')}`,
            kind: ActorKind.VISITOR,
            visitorTokenHash: tokenHash,
            lastActiveAt: now,
            expiresAt: this.buildExpiresAt(now),
          },
          update: {
            lastActiveAt: now,
            expiresAt: this.buildExpiresAt(now),
          },
          select: { id: true },
        });
        return { actorId: created.id, kind: 'VISITOR', userId: null };
      }
      if (!params.createIfMissing) {
        return null;
      }
    }

    if (!params.createIfMissing) {
      return null;
    }

    // 3. Emite nova identidade visitante opaca assinada em cookie HttpOnly
    const newRawToken = crypto.randomBytes(16).toString('hex');
    const newTokenHash = hashVisitorToken(newRawToken);
    const actor = await this.prisma.actor.create({
      data: {
        id: `act_vis_${crypto.randomUUID().replace(/-/g, '')}`,
        kind: ActorKind.VISITOR,
        visitorTokenHash: newTokenHash,
        lastActiveAt: now,
        expiresAt: this.buildExpiresAt(now),
      },
      select: { id: true },
    });

    if (params.response) {
      this.appendSetCookie(params.response, newRawToken);
    }

    return { actorId: actor.id, kind: 'VISITOR', userId: null };
  }
}
