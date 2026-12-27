import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './exec.mjs';

export function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const result = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const separator = line.indexOf('=');
    if (separator <= 0) {
      continue;
    }
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

export function getMergedLocalEnv(baseEnv = process.env) {
  if (baseEnv.ORBYZE_LOAD_ENV_FILE === 'false') {
    return { ...baseEnv };
  }
  const envFile = path.join(REPO_ROOT, '.env');
  const fromFile = parseEnvFile(envFile);
  return {
    ...fromFile,
    ...baseEnv,
  };
}
