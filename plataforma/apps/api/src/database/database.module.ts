import { type DynamicModule, Global, Module } from '@nestjs/common';
import { PRISMA_DATABASE_URL_TOKEN, PrismaService } from './prisma.service.js';

@Global()
@Module({})
export class DatabaseModule {
  static register(databaseUrl: string): DynamicModule {
    return {
      global: true,
      module: DatabaseModule,
      providers: [
        {
          provide: PRISMA_DATABASE_URL_TOKEN,
          useValue: databaseUrl,
        },
        PrismaService,
      ],
      exports: [PrismaService],
    };
  }
}
