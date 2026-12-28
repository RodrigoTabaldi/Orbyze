import path from 'node:path';
import { REPO_ROOT, runCommand } from './lib/exec.mjs';

const COMPOSE_FILE = path.join(REPO_ROOT, 'ops', 'infra', 'compose.yaml');
const action = process.argv[2] ?? 'status';

async function main() {
  switch (action) {
    case 'up':
      await runCommand('docker', ['compose', '-f', COMPOSE_FILE, 'up', '-d', '--wait'], {
        label: 'Subindo infraestrutura local (PostgreSQL+pgvector, Redis, Mailpit)',
      });
      break;
    case 'down':
      await runCommand('docker', ['compose', '-f', COMPOSE_FILE, 'down'], {
        label: 'Encerrando infraestrutura local sem apagar volumes',
      });
      break;
    case 'logs':
      await runCommand('docker', ['compose', '-f', COMPOSE_FILE, 'logs', '--tail=100'], {
        label: 'Logs recentes da infraestrutura local',
      });
      break;
    case 'status':
      await runCommand('docker', ['compose', '-f', COMPOSE_FILE, 'ps'], {
        label: 'Status dos serviços em ops/infra/compose.yaml',
      });
      break;
    default:
      throw new Error(`Ação desconhecida "${action}". Use: up, down, logs ou status.`);
  }
}

main().catch((error) => {
  console.error(`[infra] ${error.message}`);
  process.exit(1);
});
