#!/bin/sh
set -eu
: "${COMPOSE_PROJECT_NAME:?Projeto Compose obrigatório}"
docker compose ps
docker compose logs --tail=100 api worker
df -h
echo 'Verifique idade das filas, falhas SMTP e três sondagens de saúde no monitoramento; este comando não as mede.'
