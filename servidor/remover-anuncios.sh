#!/usr/bin/env bash
# Tira do site publicado anúncios de teste feitos com contas de verdade (a plataforma passou a ser de uso real).
#
#   sudo bash /opt/desapegauai/servidor/remover-anuncios.sh 13 16 17              mostra o que seria apagado
#   sudo bash /opt/desapegauai/servidor/remover-anuncios.sh 13 16 17 --confirmar  apaga
#
# Só os anúncios com esses números saem; o resto fica como está.
set -euo pipefail

PASTA=/opt/desapegauai
AMBIENTE=/etc/desapegauai.env
USUARIO=desapegauai

if [ "$(id -u)" -ne 0 ]; then
  echo "Rode com sudo." >&2
  exit 1
fi

cd "$PASTA/backend"
set -a
# shellcheck disable=SC1090
. "$AMBIENTE"
set +a
# JWT_SEGREDO: a exclusão de conta carrega o token.js, que não abre sem ele
sudo -H -u "$USUARIO" --preserve-env=NODE_ENV,DB_HOST,DB_PORT,DB_USER,DB_PASSWORD,DB_NAME,JWT_SEGREDO,PASTA_UPLOADS,PASTA_UPLOADS_PRIVADOS \
  node database/remover-anuncios.js "$@"
