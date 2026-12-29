import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getMergedLocalEnv } from './lib/env-loader.mjs';
import { REPO_ROOT, resolveSpawnTarget, runCommand } from './lib/exec.mjs';

const LOGS_DIR = path.join(REPO_ROOT, '.logs');
const WEB_PORT = process.env.WEB_PORT ?? '3000';
const API_PORT = process.env.API_PORT ?? '3001';
const AI_PORT = process.env.AI_PORT ?? '8000';

const activeChildren = [];
let shuttingDown = false;

function killTree(child) {
  if (!child || !child.pid || child.killed) {
    return;
  }

  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      try {
        child.kill('SIGTERM');
      } catch {
        // Processo já encerrado
      }
    }
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  console.log('\n[dev] Encerrando serviços locais da Orbyze...');
  for (const entry of activeChildren) {
    killTree(entry.child);
    entry.logStream.end();
  }
  process.exit(exitCode);
}

function startService({ name, command, args, cwd, env, critical }) {
  const logFile = path.join(LOGS_DIR, `${name}.log`);
  const logStream = fs.createWriteStream(logFile, { flags: 'w' });
  const { bin, binArgs } = resolveSpawnTarget(command, args);

  const child = spawn(bin, binArgs, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: false,
    detached: process.platform !== 'win32',
  });

  const prefix = `[${name}] `;
  const writePrefixed = (stream, chunk) => {
    const text = chunk.toString('utf8');
    logStream.write(text);
    for (const line of text.split(/\r?\n/)) {
      if (line.length > 0) {
        stream.write(`${prefix}${line}\n`);
      }
    }
  };

  child.stdout?.on('data', (chunk) => writePrefixed(process.stdout, chunk));
  child.stderr?.on('data', (chunk) => writePrefixed(process.stderr, chunk));

  child.on('exit', (code, signal) => {
    if (shuttingDown) {
      return;
    }
    const detail = signal ? `sinal ${signal}` : `código ${code ?? 0}`;
    if (critical && code !== 0) {
      console.error(`[dev] Serviço crítico "${name}" encerrou inesperadamente (${detail}).`);
      shutdown(code ?? 1);
      return;
    }
    console.warn(`[dev] Serviço "${name}" encerrou (${detail}). Demais serviços continuam ativos.`);
  });

  activeChildren.push({ name, child, logStream });
  return child;
}

async function main() {
  fs.mkdirSync(LOGS_DIR, { recursive: true });

  // Garante que os contratos compartilhados estejam compilados antes de subir web e api
  await runCommand('pnpm', ['--filter', '@orbyze/contracts', 'run', 'build'], {
    label: 'Preparando @orbyze/contracts para desenvolvimento local',
  });

  console.log('[dev] Iniciando serviços locais:');
  console.log(`  - Web (Next.js):  http://127.0.0.1:${WEB_PORT}  (log: .logs/web.log)`);
  console.log(`  - API (NestJS):   http://127.0.0.1:${API_PORT}/health/live  (log: .logs/api.log)`);
  console.log(`  - Worker (BullMQ): filas radar.collect / seleção 30min (log: .logs/worker.log)`);
  console.log(`  - IA (FastAPI):   http://127.0.0.1:${AI_PORT}/health/live   (log: .logs/ai.log)`);
  console.log('[dev] Pressione Ctrl+C para encerrar todos os serviços.\n');

  const localEnv = getMergedLocalEnv();
  const apiEnv = {
    API_PORT,
    API_HOST: '127.0.0.1',
    DATABASE_URL:
      localEnv.DATABASE_URL ?? 'postgresql://orbyze:orbyze_dev_password@127.0.0.1:5432/orbyze_dev',
    REDIS_URL: localEnv.REDIS_URL ?? 'redis://127.0.0.1:6379/0',
    REDIS_KEY_PREFIX: localEnv.REDIS_KEY_PREFIX ?? 'orbyze:dev',
  };

  startService({
    name: 'api',
    command: 'pnpm',
    args: ['--filter', '@orbyze/api', 'run', 'dev'],
    cwd: REPO_ROOT,
    env: apiEnv,
    critical: true,
  });

  startService({
    name: 'web',
    command: 'pnpm',
    args: [
      '--filter',
      '@orbyze/web',
      'exec',
      'next',
      'dev',
      '--hostname',
      '127.0.0.1',
      '--port',
      WEB_PORT,
    ],
    cwd: REPO_ROOT,
    env: { API_INTERNAL_URL: `http://127.0.0.1:${API_PORT}` },
    critical: true,
  });

  const sharedFeedToken =
    localEnv.FEED_SERVICE_TOKEN ?? 'orbyze_dev_feed_service_token_change_this_32_chars';
  const sharedWorkerSecret =
    localEnv.WORKER_INTERNAL_SECRET ?? 'orbyze_dev_worker_secret_change_this_32_chars';

  startService({
    name: 'worker',
    command: 'pnpm',
    args: ['--filter', '@orbyze/worker', 'run', 'dev'],
    cwd: REPO_ROOT,
    env: {
      REDIS_URL: apiEnv.REDIS_URL,
      REDIS_KEY_PREFIX: apiEnv.REDIS_KEY_PREFIX,
      API_INTERNAL_URL: `http://127.0.0.1:${API_PORT}`,
      AI_SERVICE_URL: `http://127.0.0.1:${AI_PORT}`,
      FEED_SERVICE_TOKEN: sharedFeedToken,
      WORKER_INTERNAL_SECRET: sharedWorkerSecret,
    },
    critical: false,
  });

  // FastAPI não recebe credenciais de banco de dados.
  const aiEnv = {
    ...process.env,
    FEED_SERVICE_TOKEN: sharedFeedToken,
  };
  delete aiEnv.DATABASE_URL;
  delete aiEnv.DATABASE_MIGRATION_URL;

  startService({
    name: 'ai',
    command: 'uv',
    args: [
      'run',
      '--frozen',
      'uvicorn',
      'app.main:app',
      '--host',
      '127.0.0.1',
      '--port',
      AI_PORT,
      '--reload',
    ],
    cwd: path.join(REPO_ROOT, 'plataforma', 'services', 'ai'),
    env: aiEnv,
    critical: false,
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

main().catch((error) => {
  console.error(`[dev] ${error.message}`);
  shutdown(1);
});
