#!/bin/sh
set -eu
: "${PUBLIC_URL:?URL HTTPS do ambiente obrigatório}"
case "$PUBLIC_URL" in https://*) ;; *) echo 'A URL precisa usar HTTPS.' >&2; exit 1;; esac
curl --fail --silent --show-error --max-time 15 "$PUBLIC_URL/" >/dev/null
curl --fail --silent --show-error --max-time 15 "$PUBLIC_URL/api/v1/articles" >/dev/null
echo 'Leitura pública respondeu; autenticação, tentativa, retomada e painel exigem ensaio funcional separado.'
