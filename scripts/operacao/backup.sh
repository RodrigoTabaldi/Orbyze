#!/bin/sh
# Execute com COMPOSE_FILE, COMPOSE_PROJECT_NAME e variáveis do ambiente já definidos.
set -eu
umask 077
: "${COMPOSE_PROJECT_NAME:?Projeto Compose obrigatório}"
: "${BACKUP_DIR:?Diretório privado de backup obrigatório}"
mkdir -p "$BACKUP_DIR"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
file="$BACKUP_DIR/orbyze-$stamp.dump"
test ! -e "$file"
tmp="$file.partial"
trap 'rm -f "$tmp"' EXIT HUP INT TERM
docker compose exec -T postgres sh -c 'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$tmp"
test -s "$tmp"
docker compose exec -T postgres pg_restore --list < "$tmp" > /dev/null
mv "$tmp" "$file"
sha256sum "$file" > "$file.sha256"
printf 'Backup criado e estrutura verificada: %s\n' "$file"
printf 'Uma restauração isolada ainda é necessária.\n'
