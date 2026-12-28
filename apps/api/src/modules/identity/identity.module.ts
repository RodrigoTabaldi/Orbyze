import { type DynamicModule, Global, Module } from '@nestjs/common';
import { AuthorizationGuard } from '../../common/auth/authorization.guard.js';
import { CsrfOriginGuard, TRUSTED_ORIGINS_TOKEN } from '../../common/auth/csrf-origin.guard.js';
import type { ApiEnv } from '../../config/env.js';
import { GetCurrentProfile } from './application/get-current-profile.use-case.js';
import {
  AUTH_SESSION_RESOLVER_TOKEN,
  IDENTITY_REPOSITORY_TOKEN,
  MAIL_SENDER_TOKEN,
  type AuthSessionResolver,
  type IdentityRepository,
  type MailSender,
} from './application/identity-repository.port.js';
import { ReplaceUserRoles } from './application/replace-user-roles.use-case.js';
import { UpdateDisplayName } from './application/update-display-name.use-case.js';
import { API_ENV_TOKEN, BetterAuthService } from './infrastructure/better-auth.service.js';
import {
  IDENTITY_READER_TOKEN,
  InMemoryIdentityReader,
} from './infrastructure/in-memory-identity.reader.js';
import { PrismaIdentityRepository } from './infrastructure/prisma-identity.repository.js';
import { SmtpMailSender } from './infrastructure/smtp-mail.sender.js';
import { AdminUsersController } from './presentation/admin-users.controller.js';
import { AuthConfigController } from './presentation/auth-config.controller.js';
import { MeController } from './presentation/me.controller.js';

export interface IdentityModuleOptions {
  env: ApiEnv;
  mailSender?: MailSender;
  identityRepository?: IdentityRepository;
  sessionResolver?: AuthSessionResolver;
}

@Global()
@Module({})
export class IdentityModule {
  static register(options: IdentityModuleOptions): DynamicModule {
    const mailProvider = options.mailSender
      ? {
          provide: MAIL_SENDER_TOKEN,
          useValue: options.mailSender,
        }
      : {
          provide: MAIL_SENDER_TOKEN,
          useFactory: () =>
            new SmtpMailSender({
              host: options.env.SMTP_HOST,
              port: options.env.SMTP_PORT,
              from: options.env.SMTP_FROM,
              user: options.env.SMTP_USER,
              password: options.env.SMTP_PASSWORD,
              secure: options.env.SMTP_SECURE,
              requireTLS: options.env.NODE_ENV === 'production',
            }),
        };

    const repositoryProvider = options.identityRepository
      ? {
          provide: IDENTITY_REPOSITORY_TOKEN,
          useValue: options.identityRepository,
        }
      : {
          provide: IDENTITY_REPOSITORY_TOKEN,
          useClass: PrismaIdentityRepository,
        };

    const sessionResolverProvider = options.sessionResolver
      ? {
          provide: AUTH_SESSION_RESOLVER_TOKEN,
          useValue: options.sessionResolver,
        }
      : {
          provide: AUTH_SESSION_RESOLVER_TOKEN,
          useExisting: BetterAuthService,
        };

    return {
      module: IdentityModule,
      controllers: [MeController, AdminUsersController, AuthConfigController],
      providers: [
        {
          provide: API_ENV_TOKEN,
          useValue: options.env,
        },
        {
          provide: TRUSTED_ORIGINS_TOKEN,
          useValue: options.env.AUTH_TRUSTED_ORIGINS,
        },
        {
          provide: IDENTITY_READER_TOKEN,
          useClass: InMemoryIdentityReader,
        },
        mailProvider,
        repositoryProvider,
        BetterAuthService,
        sessionResolverProvider,
        AuthorizationGuard,
        CsrfOriginGuard,
        GetCurrentProfile,
        {
          provide: UpdateDisplayName,
          inject: [IDENTITY_REPOSITORY_TOKEN],
          useFactory: (repo: IdentityRepository) => new UpdateDisplayName(repo),
        },
        {
          provide: ReplaceUserRoles,
          inject: [IDENTITY_REPOSITORY_TOKEN],
          useFactory: (repo: IdentityRepository) => new ReplaceUserRoles(repo),
        },
      ],
      exports: [
        IDENTITY_READER_TOKEN,
        IDENTITY_REPOSITORY_TOKEN,
        AUTH_SESSION_RESOLVER_TOKEN,
        TRUSTED_ORIGINS_TOKEN,
        BetterAuthService,
        AuthorizationGuard,
        CsrfOriginGuard,
      ],
    };
  }
}
