import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// The database result is supplied only by the live query in the CLI, never by an
// environment variable. This function remains pure so negative cases can be tested.
export function verificarLancamento(env, dados) {
  const pendencias = [];
  const host = (env.SMTP_HOST ?? '').trim().toLowerCase();
  if (!host || !env.SMTP_USER?.trim() || !env.SMTP_PASSWORD?.trim()) {
    pendencias.push('Credenciais e servidor SMTP estão incompletos.');
  }
  if (
    /^(localhost|127(?:\.\d+){3}|::1|mailpit|mailhog|smtp4dev)$/.test(host) ||
    /(?:^|[.-])(mailpit|mailhog|smtp4dev)(?:[.-]|$)/.test(host)
  ) {
    pendencias.push('Servidor de e-mail de teste não é permitido em produção.');
  }
  if (!dados) {
    pendencias.push('Não foi possível verificar o conteúdo no banco de destino.');
  } else {
    if (dados.editorialPublicado < 1)
      pendencias.push('Não há conteúdo editorial publicado aprovado.');
    if (dados.demonstracao > 0) pendencias.push('Há conteúdo de demonstração no banco de destino.');
  }
  // Deliberately fail closed until these controls have implementation and evidence.
  pendencias.push('Entrega, restauração e prontidão ainda não possuem validação integrada.');
  return pendencias;
}

function consultarBanco() {
  if (!process.env.COMPOSE_PROJECT_NAME) return null;
  const sql =
    "SELECT count(*) FILTER (WHERE c.origin = 'EDITORIAL' AND c.status = 'PUBLISHED' AND r.editorial_state = 'PUBLISHED' AND r.reviewed_by_id IS NOT NULL AND r.reviewed_at IS NOT NULL), count(*) FILTER (WHERE c.origin = 'DEMO_SEED') FROM contents c LEFT JOIN content_revisions r ON r.id = c.published_revision_id AND r.content_id = c.id;";
  const result = spawnSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'postgres',
      'sh',
      '-c',
      'exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -F "|" -c "$1"',
      'sh',
      sql,
    ],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) return null;
  const match = result.stdout.trim().match(/^(\d+)\|(\d+)$/);
  return match ? { editorialPublicado: Number(match[1]), demonstracao: Number(match[2]) } : null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pendencias = verificarLancamento(process.env, consultarBanco());
  for (const pendencia of pendencias) console.error(`BLOQUEIO: ${pendencia}`);
  process.exitCode = pendencias.length ? 1 : 0;
}
