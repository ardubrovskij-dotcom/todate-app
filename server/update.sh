#!/usr/bin/env bash
# Вызывается из /usr/local/bin/todate-update после git fetch/reset.
# Выкладываем, если текущая версия ещё не выложена (в том числе после неудачной попытки),
# и пишем отчёт в /opt/todate/status — его отдаёт /deploy-status, а проверяет GitHub Actions.
set -uo pipefail
APP=/opt/todate; ST="$APP/status"
mkdir -p "$ST"
cd "$APP/src"
new=$(git rev-parse HEAD)
[ "$(cat "$APP/deployed" 2>/dev/null)" = "$new" ] && exit 0
# одна и та же сломанная версия — не чаще раза в 10 минут
if [ "$(cat "$ST/failed_sha" 2>/dev/null)" = "$new" ] && [ -n "$(find "$ST/failed_sha" -mmin -10 2>/dev/null)" ]; then exit 0; fi
printf '{"sha":"%s","state":"deploying","at":"%s"}\n' "$new" "$(date -u +%FT%TZ)" > "$ST/status.json"
if bash server/deploy.sh > "$ST/deploy.log" 2>&1; then
  echo "$new" > "$APP/deployed"; rm -f "$ST/failed_sha"
  printf '{"sha":"%s","state":"ok","at":"%s"}\n' "$new" "$(date -u +%FT%TZ)" > "$ST/status.json"
else
  echo "$new" > "$ST/failed_sha"
  printf '{"sha":"%s","state":"failed","at":"%s"}\n' "$new" "$(date -u +%FT%TZ)" > "$ST/status.json"
  exit 1
fi
