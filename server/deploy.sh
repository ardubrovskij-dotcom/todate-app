#!/usr/bin/env bash
# Вызывается автообновлением (todate-update) после каждого нового коммита
set -euo pipefail
APP=/opt/todate; ENV="$APP/.env"
cd "$(dirname "$0")"
# пароль базы создаём один раз и храним только на сервере
grep -q '^POSTGRES_PASSWORD=.' "$ENV" || echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" >> "$ENV"
# Пока свой домен не куплен — бесплатный адрес вида 1-2-3-4.sslip.io (указывает на IP сервера)
if ! grep -q '^API_DOMAIN=.' "$ENV"; then
  ip=$(curl -s --max-time 10 https://api.ipify.org || hostname -I | awk '{print $1}')
  echo "API_DOMAIN=${ip//./-}.sslip.io" >> "$ENV"
fi
export APP_VERSION="$(git rev-parse --short HEAD)"
docker compose --env-file "$ENV" -p todate up -d --build --remove-orphans
docker image prune -f >/dev/null
