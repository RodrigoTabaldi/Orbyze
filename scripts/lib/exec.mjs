import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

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
