#!/bin/sh
# Início dos serviços na hospedagem (ver Dockerfile e docs/deploy-railway.md).
set -eu
APP_DIR="${APP_DIR:-/app}"
case "${CRYPTORADAR_SERVICE:-}" in
  api)
    cd "$APP_DIR/apps/api"
    exec "$APP_DIR/node_modules/.bin/tsx" src/server.ts
    ;;
  worker)
    cd "$APP_DIR/apps/worker"
    exec "$APP_DIR/node_modules/.bin/tsx" src/main.ts
    ;;
  *)
    echo "Defina a variável CRYPTORADAR_SERVICE como api ou worker" >&2
    exit 1
    ;;
esac
