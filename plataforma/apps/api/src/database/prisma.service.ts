import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

export const PRISMA_DATABASE_URL_TOKEN = Symbol('PRISMA_DATABASE_URL_TOKEN');
export const PRISMA_READ_DATABASE_URL_TOKEN = Symbol('PRISMA_READ_DATABASE_URL_TOKEN');
export const PRISMA_AI_DATABASE_URL_TOKEN = Symbol('PRISMA_AI_DATABASE_URL_TOKEN');

export function withPrismaPoolParams(
  databaseUrl: string,
  connectionLimit?: number,
  poolTimeoutSeconds?: number,
): string {
  try {
    const parsed = new URL(databaseUrl);
    if (connectionLimit && !parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', String(connectionLimit));
    }
    if (poolTimeoutSeconds && !parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', String(poolTimeoutSeconds));
    }
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '10');
    }
    return parsed.toString();
  } catch {
    return databaseUrl;
  }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(PRISMA_DATABASE_URL_TOKEN) databaseUrl: string) {
    super({
      datasources: {
        db: {
          url: databaseUrl,
        },
      },
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

@Injectable()
export class PrismaReadService extends PrismaService {
  constructor(@Inject(PRISMA_READ_DATABASE_URL_TOKEN) databaseUrl: string) {
    super(databaseUrl);
  }
}

@Injectable()
export class PrismaAiService extends PrismaService {
  constructor(@Inject(PRISMA_AI_DATABASE_URL_TOKEN) databaseUrl: string) {
    super(databaseUrl);
  }
}
