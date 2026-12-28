import { type DynamicModule, Global, Module, type Provider } from '@nestjs/common';
import {
  PRISMA_AI_DATABASE_URL_TOKEN,
  PRISMA_DATABASE_URL_TOKEN,
  PRISMA_READ_DATABASE_URL_TOKEN,
  PrismaAiService,
  PrismaReadService,
  PrismaService,
  withPrismaPoolParams,
} from './prisma.service.js';

export interface DatabaseModuleOptions {
  databaseUrl: string;
  readDatabaseUrl?: string;
  aiDatabaseUrl?: string;
  connectionLimit?: number;
  poolTimeoutSeconds?: number;
}

@Global()
@Module({})
export class DatabaseModule {
  static register(input: string | DatabaseModuleOptions): DynamicModule {
    const options: DatabaseModuleOptions =
      typeof input === 'string' ? { databaseUrl: input } : input;

    const primaryUrl = withPrismaPoolParams(
      options.databaseUrl,
      options.connectionLimit,
      options.poolTimeoutSeconds,
    );
    const hasDistinctReadReplica =
      Boolean(options.readDatabaseUrl) && options.readDatabaseUrl !== options.databaseUrl;
    const hasDistinctAiDb =
      Boolean(options.aiDatabaseUrl) && options.aiDatabaseUrl !== options.databaseUrl;

    const readProvider: Provider = hasDistinctReadReplica
      ? PrismaReadService
      : {
          provide: PrismaReadService,
          useExisting: PrismaService,
        };

    const aiProvider: Provider = hasDistinctAiDb
      ? PrismaAiService
      : {
          provide: PrismaAiService,
          useExisting: PrismaService,
        };

    return {
      global: true,
      module: DatabaseModule,
      providers: [
        {
          provide: PRISMA_DATABASE_URL_TOKEN,
          useValue: primaryUrl,
        },
        {
          provide: PRISMA_READ_DATABASE_URL_TOKEN,
          useValue: withPrismaPoolParams(
            options.readDatabaseUrl ?? options.databaseUrl,
            options.connectionLimit,
            options.poolTimeoutSeconds,
          ),
        },
        {
          provide: PRISMA_AI_DATABASE_URL_TOKEN,
          useValue: withPrismaPoolParams(
            options.aiDatabaseUrl ?? options.databaseUrl,
            options.connectionLimit,
            options.poolTimeoutSeconds,
          ),
        },
        PrismaService,
        readProvider,
        aiProvider,
      ],
      exports: [PrismaService, PrismaReadService, PrismaAiService],
    };
  }
}
