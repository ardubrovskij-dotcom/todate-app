#!/usr/bin/env bash
# Вызывается из /usr/local/bin/todate-update после git fetch/reset.
# Выкладываем, если текущая версия ещё не выложена (в том числе после неудачной попытки).
set -euo pipefail
APP=/opt/todate
cd "$APP/src"
new=$(git rev-parse HEAD)
[ "$(cat "$APP/deployed" 2>/dev/null)" = "$new" ] && exit 0
echo "Выкладываю $(git log --oneline -1)"
bash server/deploy.sh
echo "$new" > "$APP/deployed"
echo "Готово: $new"
