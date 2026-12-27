import crypto from 'node:crypto';
import readline from 'node:readline';
import { ActorKind, PrismaClient, UserRole } from '@prisma/client';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { loadApiEnv } from '../../../config/env.js';

interface ParsedArgs {
  email?: string;
  name?: string;
  passwordStdin: boolean;
  promoteExisting: boolean;
}

function parseArgs(argv: readonly string[]): ParsedArgs {
  const result: ParsedArgs = {
    passwordStdin: false,
    promoteExisting: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--email' && argv[i + 1]) {
      result.email = argv[i + 1]?.trim().toLowerCase();
      i += 1;
    } else if (arg === '--name' && argv[i + 1]) {
      result.name = argv[i + 1]?.trim();
      i += 1;
    } else if (arg === '--password-stdin') {
      result.passwordStdin = true;
    } else if (arg === '--promote-existing') {
      result.promoteExisting = true;
    }
  }

  return result;
}

async function readPasswordFromStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks)
    .toString('utf8')
    .replace(/\r?\n$/, '');
}

async function promptHiddenPassword(question: string): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new Error(
      'Terminal não interativo: forneça a senha via --password-stdin ou variável ORBYZE_BOOTSTRAP_ADMIN_PASSWORD (nunca há senha padrão).',
    );
  }

  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    const stdin = process.stdin;
    let password = '';
    process.stdout.write(question);

    const onData = (charBuffer: Buffer) => {
      const char = charBuffer.toString('utf8');
      if (char === '\n' || char === '\r' || char === '\u0004') {
        stdin.setRawMode?.(false);
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        rl.close();
        resolve(password);
      } else if (char === '\u0003') {
        stdin.setRawMode?.(false);
        stdin.removeListener('data', onData);
        rl.close();
        reject(new Error('Operação cancelada pelo operador.'));
      } else if (char === '\u007f' || char === '\b') {
        password = password.slice(0, -1);
      } else {
        password += char;
      }
    };

    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function resolvePassword(args: ParsedArgs): Promise<string> {
  if (args.passwordStdin) {
    return readPasswordFromStdin();
  }
  const fromEnv = process.env.ORBYZE_BOOTSTRAP_ADMIN_PASSWORD;
  if (fromEnv && fromEnv.length > 0) {
    return fromEnv;
  }
  return promptHiddenPassword('Senha inicial do administrador (>= 10 caracteres, sem eco): ');
}

export async function bootstrapFirstAdmin(options: {
  email: string;
  name: string;
  password: string;
  promoteExisting?: boolean;
  prisma: PrismaClient;
}): Promise<{ userId: string; email: string; roles: readonly string[]; auditId: string }> {
  const email = options.email.trim().toLowerCase();
  const name = options.name.trim();
  const password = options.password;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Informe um endereço de e-mail válido com --email.');
  }
  if (name.length < 2 || name.length > 80) {
    throw new Error('Informe um nome entre 2 e 80 caracteres com --name.');
  }
  if (password.length < 10) {
    throw new Error(
      'A senha do primeiro administrador deve ter no mínimo 10 caracteres (não existe senha padrão).',
    );
  }

  const existingAdmins = await options.prisma.userRoleAssignment.count({
    where: { role: UserRole.ADMIN },
  });

  if (existingAdmins > 0 && !options.promoteExisting) {
    throw new Error(
      'Já existe ao menos um administrador cadastrado. Use --promote-existing apenas se desejar promover explicitamente outra conta.',
    );
  }

  const env = loadApiEnv();
  const auth = betterAuth({
    appName: 'Orbyze',
    baseURL: env.AUTH_BASE_URL,
    basePath: '/api/auth',
    secret: env.AUTH_SECRET,
    database: prismaAdapter(options.prisma, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    advanced: {
      database: { validateSchema: false },
    },
  });

  let userId: string;
  const existingUser = await options.prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    if (!options.promoteExisting) {
      throw new Error(
        'Já existe uma conta com este e-mail. Use --promote-existing para promover a conta existente sem alterar sua senha.',
      );
    }
    userId = existingUser.id;
  } else {
    const created = await auth.api.signUpEmail({
      body: {
        name,
        email,
        password,
      },
    });
    if (!created?.user?.id) {
      throw new Error('Não foi possível criar a conta inicial pelo Better Auth.');
    }
    userId = created.user.id;
  }

  const auditId = await options.prisma.$transaction(async (tx) => {
    const previousRoleRows = await tx.userRoleAssignment.findMany({
      where: { userId },
      select: { role: true },
    });
    const previousRoles = previousRoleRows.map((row) => row.role);

    await tx.user.update({
      where: { id: userId },
      data: {
        name,
        emailVerified: true,
        role: UserRole.ADMIN,
      },
    });

    await tx.userRoleAssignment.deleteMany({ where: { userId } });
    await tx.userRoleAssignment.createMany({
      data: [
        { userId, role: UserRole.MEMBER },
        { userId, role: UserRole.ADMIN },
      ],
    });

    const existingActor = await tx.actor.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!existingActor) {
      await tx.actor.create({
        data: {
          id: `act_acc_${crypto.randomUUID().replace(/-/g, '')}`,
          kind: ActorKind.ACCOUNT,
          userId,
        },
      });
    }

    const newAuditId = `aud_${crypto.randomUUID().replace(/-/g, '')}`;
    await tx.auditLog.create({
      data: {
        id: newAuditId,
        actorUserId: null,
        actorLabel: 'cli:admin-bootstrap',
        targetUserId: userId,
        action: 'BOOTSTRAP_FIRST_ADMIN',
        previousRoles,
        newRoles: [UserRole.MEMBER, UserRole.ADMIN],
        requestId: null,
        metadataJson: {
          source: 'cli',
          promoteExisting: Boolean(options.promoteExisting),
        },
      },
    });

    return newAuditId;
  });

  return {
    userId,
    email,
    roles: ['member', 'admin'],
    auditId,
  };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (!args.email || !args.name) {
    console.error(
      'Uso: pnpm admin:bootstrap -- --email <admin@dominio> --name "<Nome>" [--password-stdin] [--promote-existing]\n' +
        'A senha é solicitada sem eco no terminal, via --password-stdin ou via ORBYZE_BOOTSTRAP_ADMIN_PASSWORD (nunca existe senha padrão).',
    );
    process.exit(1);
  }

  const password = await resolvePassword(args);
  const env = loadApiEnv();
  const prisma = new PrismaClient({
    datasources: { db: { url: env.DATABASE_URL } },
  });

  try {
    const result = await bootstrapFirstAdmin({
      email: args.email,
      name: args.name,
      password,
      promoteExisting: args.promoteExisting,
      prisma,
    });
    console.log(
      JSON.stringify({
        status: 'ok',
        userId: result.userId,
        roles: result.roles,
        auditId: result.auditId,
      }),
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  process.argv[1] && process.argv[1].replaceAll('\\', '/').endsWith('create-first-admin.ts');

if (isDirectExecution) {
  main().catch((error: unknown) => {
    console.error(
      '[admin:bootstrap] FALHA:',
      error instanceof Error ? error.message : 'Erro inesperado.',
    );
    process.exit(1);
  });
}
