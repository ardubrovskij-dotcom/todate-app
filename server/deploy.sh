#!/usr/bin/env bash
# Вызывается автообновлением после каждого нового коммита: собирает сайт и перезапускает сервер
set -euo pipefail
APP=/opt/todate; ENV="$APP/.env"
cd "$(dirname "$0")"
SRC="$(cd .. && pwd)"

# пароль базы создаём один раз и храним только на сервере
grep -q '^POSTGRES_PASSWORD=.' "$ENV" || echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" >> "$ENV"
# Пока свой домен не куплен — бесплатный адрес вида 1-2-3-4.sslip.io (указывает на IP сервера)
if ! grep -q '^API_DOMAIN=.' "$ENV"; then
  ip=$(curl -s --max-time 10 https://api.ipify.org || hostname -I | awk '{print $1}')
  echo "API_DOMAIN=${ip//./-}.sslip.io" >> "$ENV"
fi
mkdir -p "$APP/www" "$APP/uploads" "$APP/status"
chown 1000:1000 "$APP/uploads"   # API работает в контейнере от пользователя node (uid 1000)

# Сайт: пересобираем, только если менялось само приложение (не серверная часть)
front=$(git -C "$SRC" rev-parse HEAD:src HEAD:public HEAD:index.html HEAD:package-lock.json HEAD:vite.config.ts 2>/dev/null | sha1sum | cut -c1-40)
if [ "$(cat "$APP/front.sha" 2>/dev/null)" != "$front" ] || [ ! -f "$APP/www/index.html" ]; then
  echo "== Сборка сайта"
  lock=$(sha1sum "$SRC/package-lock.json" | cut -c1-40)
  install='true'
  [ "$(cat "$APP/lock.sha" 2>/dev/null)" = "$lock" ] && [ -d "$SRC/node_modules" ] || install='npm ci --no-audit --no-fund'
  docker run --rm -v "$SRC":/app -w /app -e NODE_OPTIONS=--max-old-space-size=700 node:22-alpine \
    sh -c "$install && npm run build"
  echo "$lock" > "$APP/lock.sha"
  # сначала файлы, index.html последним — чтобы никто не получил страницу без скриптов
  rm -rf "$APP/www/.tmp-new" && cp -a "$SRC/dist" "$APP/www/.tmp-new"
  (cd "$APP/www/.tmp-new" && find . -type f ! -name index.html -exec cp --parents -a {} "$APP/www/" \;)
  cp -a "$APP/www/.tmp-new/index.html" "$APP/www/index.html"
  rm -rf "$APP/www/.tmp-new"
  find "$APP/www/assets" -type f -mtime +7 -delete 2>/dev/null || true
  echo "$front" > "$APP/front.sha"
fi

echo "== Сервер"
export APP_VERSION="$(git rev-parse --short HEAD)"
docker compose --env-file "$ENV" -p todate up -d --build --remove-orphans
docker image prune -f >/dev/null
