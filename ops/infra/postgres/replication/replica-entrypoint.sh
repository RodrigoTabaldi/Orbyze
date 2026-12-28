#!/bin/sh
set -e

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  echo "[postgres-replica] Aguardando postgres-primary..."
  until PGPASSWORD="${POSTGRES_REPLICATION_PASSWORD:-orbyze_repl_password}" pg_isready -h postgres-primary -p 5432 -U replicator; do
    sleep 1
  done

  rm -rf "$PGDATA"/*
  PGPASSWORD="${POSTGRES_REPLICATION_PASSWORD:-orbyze_repl_password}" pg_basebackup \
    -h postgres-primary \
    -p 5432 \
    -U replicator \
    -D "$PGDATA" \
    -Fp -Xs -P -R
  chmod 0700 "$PGDATA"
fi

exec docker-entrypoint.sh postgres -c hot_standby=on -c max_connections=200
