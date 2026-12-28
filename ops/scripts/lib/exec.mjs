import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
);

/**
 * Resolve o executável de forma portável em Windows e Linux sem DEP0190.
 * @param {string} command
 * @param {string[]} args
 * @returns {{ bin: string; binArgs: string[] }}
 */
export function resolveSpawnTarget(command, args) {
  if (command === 'pnpm') {
    const npmExecPath = process.env.npm_execpath;
    if (npmExecPath && /\.(c?js|mjs)$/i.test(npmExecPath)) {
      return { bin: process.execPath, binArgs: [npmExecPath, ...args] };
    }
    if (process.platform === 'win32') {
      return { bin: process.env.ComSpec ?? 'cmd.exe', binArgs: ['/d', '/c', 'pnpm.cmd', ...args] };
    }
  }

  if (process.platform === 'win32' && (command === 'npm' || command === 'npx')) {
    return {
      bin: process.env.ComSpec ?? 'cmd.exe',
      binArgs: ['/d', '/c', `${command}.cmd`, ...args],
    };
  }

  return { bin: command, binArgs: args };
}

/**
 * Executa um comando de forma portável em Windows e Linux, propagando falha.
 * @param {string} command
 * @param {string[]} args
 * @param {{ cwd?: string; env?: NodeJS.ProcessEnv; label?: string }} [options]
 */
export function runCommand(command, args, options = {}) {
  const { cwd = REPO_ROOT, env = process.env, label } = options;
  const { bin, binArgs } = resolveSpawnTarget(command, args);

  if (label) {
    console.log(`\n==> ${label}`);
  }

  return new Promise((resolve, reject) => {
    const child = spawn(bin, binArgs, {
      cwd,
      env,
      stdio: 'inherit',
      shell: false,
    });

    child.on('error', (error) => {
      reject(new Error(`Falha ao iniciar "${command}": ${error.message}`));
    });

    child.on('exit', (code, signal) => {
      if (signal) {
        reject(
          new Error(`Comando "${command} ${args.join(' ')}" interrompido por sinal ${signal}.`),
        );
        return;
      }
      if (code !== 0) {
        reject(new Error(`Comando "${command} ${args.join(' ')}" falhou com código ${code}.`));
        return;
      }
      resolve();
    });
  });
}

/**
 * Inicia um processo gerenciado em grupo próprio (POSIX) para permitir encerramento completo da árvore.
 * @param {string} command
 * @param {string[]} args
 * @param {{
 *   cwd?: string;
 *   env?: NodeJS.ProcessEnv;
 *   name?: string;
 *   onStdout?: (chunk: Buffer) => void;
 *   onStderr?: (chunk: Buffer) => void;
 * }} [options]
 */
export function spawnManaged(command, args, options = {}) {
  const { bin, binArgs } = resolveSpawnTarget(command, args);
  const child = spawn(bin, binArgs, {
    cwd: options.cwd ?? REPO_ROOT,
    env: options.env ?? process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  });

  if (options.onStdout) {
    child.stdout?.on('data', options.onStdout);
  }
  if (options.onStderr) {
    child.stderr?.on('data', options.onStderr);
  }

  return child;
}

/**
 * Encerra um processo gerenciado e seus subprocessos (Windows e POSIX), fechando pipes abertos.
 * @param {import('node:child_process').ChildProcess | null | undefined} child
 */
export async function stopProcess(child) {
  if (!child) {
    return;
  }

  const pid = child.pid;
  const cleanupStreams = () => {
    child.stdout?.destroy();
    child.stderr?.destroy();
  };

  if (process.platform === 'win32') {
    if (child.exitCode === null && pid) {
      await new Promise((resolve) => {
        const killer = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], {
          stdio: 'ignore',
        });
        killer.once('exit', () => resolve());
        killer.once('error', () => resolve());
      });
    }
    cleanupStreams();
    return;
  }

  // Em POSIX, detached: true cria um grupo de processos (pgid === pid), garantindo que
  // pnpm e processos filhos (ex.: next-server, tsx) sejam encerrados juntos.
  if (pid) {
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      // Grupo já encerrado
    }
  } else if (child.exitCode === null) {
    child.kill('SIGTERM');
  }

  if (child.exitCode === null) {
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (pid) {
          try {
            process.kill(-pid, 'SIGKILL');
          } catch {
            // Grupo já encerrado
          }
        } else if (child.exitCode === null) {
          child.kill('SIGKILL');
        }
        resolve();
      }, 4000);
      child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  if (pid) {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      // Grupo já encerrado
    }
  }

  cleanupStreams();
}
