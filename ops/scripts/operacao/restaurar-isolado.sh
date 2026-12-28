#!/bin/sh
# Restauração somente em container descartável sem rede e sem volume externo.
set -eu
umask 077
file=${1:?Informe o caminho do backup}
test -f "$file" && test -f "$file.sha256"
sha256sum -c "$file.sha256"
name="orbyze-restore-$(date -u +%Y%m%d%H%M%S)-$$"
cleanup() { docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT HUP INT TERM
docker run -d --name "$name" --network none -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_USER=restore -e POSTGRES_DB=restore pgvector/pgvector:pg17 >/dev/null
i=0
until docker exec "$name" pg_isready -h 127.0.0.1 -U restore -d restore >/dev/null 2>&1; do
  i=$((i+1)); test "$i" -lt 60 || { echo 'Banco temporário não ficou pronto.' >&2; exit 1; }; sleep 1
done
docker exec -i "$name" sh -c 'cat > /tmp/backup.dump' < "$file"
docker exec "$name" pg_restore -U restore -d restore --exit-on-error --no-owner --no-acl /tmp/backup.dump
docker exec "$name" psql -X -v ON_ERROR_STOP=1 -U restore -d restore -c "SELECT 'contents' AS tabela, count(*) FROM contents UNION ALL SELECT 'content_revisions', count(*) FROM content_revisions UNION ALL SELECT 'attempts', count(*) FROM attempts UNION ALL SELECT 'exercise_completions', count(*) FROM exercise_completions UNION ALL SELECT 'favorites', count(*) FROM favorites;"
echo 'Restauração isolada concluída; compare as contagens com as registradas no instante do backup.'
