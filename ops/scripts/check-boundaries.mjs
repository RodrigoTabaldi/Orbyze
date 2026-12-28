import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from './lib/exec.mjs';

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']);
const IGNORED_DIRS = new Set([
  'node_modules',
  'dist',
  '.next',
  '.turbo',
  'coverage',
  '.venv',
  '__pycache__',
]);

const IMPORT_PATTERNS = [
  /(?:^|[^\w$])(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/gm,
  /(?:^|[^\w$])import\s*\(\s*['"]([^'"]+)['"]\s*\)/gm,
  /(?:^|[^\w$])require\s*\(\s*['"]([^'"]+)['"]\s*\)/gm,
];

function walkSourceFiles(dir, collected = []) {
  if (!fs.existsSync(dir)) {
    return collected;
  }

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(fullPath, collected);
    } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      collected.push(fullPath);
    }
  }

  return collected;
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

export function extractImportSpecifiers(source) {
  const cleaned = stripComments(source);
  const specifiers = new Set();

  for (const regex of IMPORT_PATTERNS) {
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(cleaned)) !== null) {
      if (match[1]) {
        specifiers.add(match[1]);
      }
    }
  }

  return [...specifiers];
}

function toPosix(filePath) {
  return filePath.split(path.sep).join('/');
}

function getWorkspaceOwner(rootDir, filePath) {
  const rel = toPosix(path.relative(rootDir, filePath));
  const parts = rel.split('/');
  if (parts[0] === 'plataforma' && (parts[1] === 'apps' || parts[1] === 'packages') && parts[2]) {
    return `${parts[1]}/${parts[2]}`;
  }
  if ((parts[0] === 'apps' || parts[0] === 'packages') && parts[1]) {
    return `${parts[0]}/${parts[1]}`;
  }
  return null;
}

function evaluateApiCleanArchitecture(rootDir, filePath, specifier) {
  const rel = toPosix(path.relative(rootDir, filePath));
  const match = rel.match(
    /^(?:plataforma\/)?apps\/api\/src\/modules\/([^/]+)\/(domain|application|infrastructure|presentation)\//,
  );
  if (!match) {
    return null;
  }

  const [, moduleName, layer] = match;
  const infraPackages = ['@nestjs/', '@prisma/', 'prisma', 'pg', 'ioredis', 'bullmq'];

  if (layer === 'domain' || layer === 'application') {
    for (const pkg of infraPackages) {
      if (specifier === pkg || specifier.startsWith(pkg)) {
        return `Camada "${layer}" do módulo "${moduleName}" deve permanecer livre de infraestrutura/framework ("${specifier}").`;
      }
    }
  }

  if (specifier.startsWith('.')) {
    const resolvedRel = toPosix(
      path.relative(rootDir, path.resolve(path.dirname(filePath), specifier)),
    );
    const targetMatch = resolvedRel.match(
      /^(?:plataforma\/)?apps\/api\/src\/modules\/([^/]+)\/(domain|application|infrastructure|presentation)\//,
    );
    if (targetMatch) {
      const [, targetModule, targetLayer] = targetMatch;
      if (targetModule === moduleName) {
        if (layer === 'domain' && targetLayer !== 'domain') {
          return `Camada "domain" de "${moduleName}" não pode importar "${targetLayer}".`;
        }
        if (
          layer === 'application' &&
          (targetLayer === 'infrastructure' || targetLayer === 'presentation')
        ) {
          return `Camada "application" de "${moduleName}" não pode importar "${targetLayer}".`;
        }
      } else if (targetLayer === 'infrastructure' || targetLayer === 'presentation') {
        return `Módulo "${moduleName}" não pode importar detalhes internos ("${targetLayer}") do módulo "${targetModule}".`;
      }
    }
  }

  return null;
}

function evaluateSpecifier(rootDir, filePath, owner, specifier) {
  if (owner === 'apps/api') {
    const cleanViolation = evaluateApiCleanArchitecture(rootDir, filePath, specifier);
    if (cleanViolation) {
      return cleanViolation;
    }
  }

  // 1. Verificar imports relativos que escapam do pacote proprietário
  if (specifier.startsWith('.')) {
    const resolvedTarget = path.resolve(path.dirname(filePath), specifier);
    const baseDir = fs.existsSync(path.join(rootDir, 'plataforma'))
      ? path.join(rootDir, 'plataforma')
      : rootDir;
    const ownerRoot = path.resolve(baseDir, owner);
    const relativeToOwner = path.relative(ownerRoot, resolvedTarget);
    const escapesOwner = relativeToOwner.startsWith('..') || path.isAbsolute(relativeToOwner);

    if (escapesOwner) {
      const targetRel = toPosix(path.relative(rootDir, resolvedTarget));
      return `Import relativo "${specifier}" (resolve para "${targetRel}") ultrapassa a fronteira de "${owner}".`;
    }
    return null;
  }

  // 2. Verificar imports por nome/caminho de outros workspaces
  const forbiddenByOwner = {
    'apps/web': [
      {
        match: (s) => s === '@orbyze/contracts/queues' || s.startsWith('@orbyze/contracts/queues/'),
        reason:
          'apps/web só pode importar o cliente público de @orbyze/contracts (nunca esquemas internos de fila).',
      },
      {
        match: (s) =>
          s === '@orbyze/api' ||
          s.startsWith('@orbyze/api/') ||
          s.startsWith('apps/api') ||
          s.startsWith('plataforma/apps/api'),
        reason: 'apps/web não pode importar código de apps/api.',
      },
      {
        match: (s) =>
          s === '@orbyze/worker' ||
          s.startsWith('@orbyze/worker/') ||
          s.startsWith('apps/worker') ||
          s.startsWith('plataforma/apps/worker'),
        reason: 'apps/web não pode importar código de apps/worker.',
      },
      {
        match: (s) => s.startsWith('services/ai') || s.startsWith('plataforma/services/ai'),
        reason: 'apps/web não pode importar código de services/ai.',
      },
    ],
    'apps/api': [
      {
        match: (s) =>
          s === '@orbyze/worker' ||
          s.startsWith('@orbyze/worker/') ||
          s.startsWith('apps/worker') ||
          s.startsWith('plataforma/apps/worker'),
        reason:
          'apps/api e apps/worker compartilham apenas esquemas de fila em @orbyze/contracts/queues, nunca código do outro processo.',
      },
      {
        match: (s) =>
          s === '@orbyze/web' ||
          s.startsWith('@orbyze/web/') ||
          s.startsWith('apps/web') ||
          s.startsWith('plataforma/apps/web'),
        reason: 'apps/api não pode importar código de apps/web.',
      },
    ],
    'apps/worker': [
      {
        match: (s) =>
          s === '@orbyze/api' ||
          s.startsWith('@orbyze/api/') ||
          s.startsWith('apps/api') ||
          s.startsWith('plataforma/apps/api'),
        reason:
          'apps/worker e apps/api compartilham apenas esquemas de fila em @orbyze/contracts/queues, nunca o processo HTTP do outro.',
      },
      {
        match: (s) =>
          s === '@orbyze/web' ||
          s.startsWith('@orbyze/web/') ||
          s.startsWith('apps/web') ||
          s.startsWith('plataforma/apps/web'),
        reason: 'apps/worker não pode importar código de apps/web.',
      },
    ],
  };

  if (owner.startsWith('packages/')) {
    if (
      specifier.startsWith('@orbyze/web') ||
      specifier.startsWith('@orbyze/api') ||
      specifier.startsWith('@orbyze/worker') ||
      specifier.startsWith('apps/') ||
      specifier.startsWith('plataforma/apps/') ||
      specifier.startsWith('services/') ||
      specifier.startsWith('plataforma/services/')
    ) {
      return `${owner} não pode importar código de aplicações (${specifier}).`;
    }
    return null;
  }

  const rules = forbiddenByOwner[owner] ?? [];
  for (const rule of rules) {
    if (rule.match(specifier)) {
      return rule.reason;
    }
  }

  return null;
}

/**
 * Valida fronteiras de importação em apps/* e packages/* a partir de rootDir.
 * @param {string} rootDir
 * @returns {{ ok: boolean; checkedFiles: number; violations: Array<{ file: string; owner: string; specifier: string; reason: string }> }}
 */
export function checkMonorepoBoundaries(rootDir = REPO_ROOT) {
  const baseDir = fs.existsSync(path.join(rootDir, 'plataforma'))
    ? path.join(rootDir, 'plataforma')
    : rootDir;
  const dirsToScan = [path.join(baseDir, 'apps'), path.join(baseDir, 'packages')];
  const files = dirsToScan.flatMap((dir) => walkSourceFiles(dir));
  const violations = [];

  for (const filePath of files) {
    const owner = getWorkspaceOwner(rootDir, filePath);
    if (!owner) {
      continue;
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const specifiers = extractImportSpecifiers(content);

    for (const specifier of specifiers) {
      const reason = evaluateSpecifier(rootDir, filePath, owner, specifier);
      if (reason) {
        violations.push({
          file: toPosix(path.relative(rootDir, filePath)),
          owner,
          specifier,
          reason,
        });
      }
    }
  }

  return {
    ok: violations.length === 0,
    checkedFiles: files.length,
    violations,
  };
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  const targetRoot = process.argv[2] ? path.resolve(process.argv[2]) : REPO_ROOT;
  const result = checkMonorepoBoundaries(targetRoot);

  if (!result.ok) {
    console.error(
      `[check:boundaries] Encontrada(s) ${result.violations.length} violação(ões) de fronteira:`,
    );
    for (const violation of result.violations) {
      console.error(
        `  - ${violation.file}: import proibido "${violation.specifier}" -> ${violation.reason}`,
      );
    }
    process.exit(1);
  }

  console.log(
    `[check:boundaries] OK — ${result.checkedFiles} arquivo(s) verificado(s), nenhuma importação proibida.`,
  );
}
