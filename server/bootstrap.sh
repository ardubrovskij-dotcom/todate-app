#!/usr/bin/env bash
# Первичная настройка сервера To Date. Запускается один раз под root:
#   curl -fsSL https://raw.githubusercontent.com/ardubrovskij-dotcom/todate-app/claude/peaceful-gates-hwpz3o/server/bootstrap.sh | bash
# Что делает: обновляет систему, ставит Docker и git, файрвол, файл подкачки,
# спрашивает токен бота (хранится только на сервере), проверяет Telegram API
# и включает автообновление из GitHub (сервер сам забирает новые версии).
set -euo pipefail

REPO="https://github.com/ardubrovskij-dotcom/todate-app.git"
BRANCH="${TODATE_BRANCH:-claude/peaceful-gates-hwpz3o}"
APP=/opt/todate
ok()   { printf '\033[32m✓ %s\033[0m\n' "$*"; }
warn() { printf '\033[33m! %s\033[0m\n' "$*"; }
step() { printf '\n\033[1m== %s\033[0m\n' "$*"; }

[ "$(id -u)" = 0 ] || { echo "Запустите под root"; exit 1; }
export DEBIAN_FRONTEND=noninteractive

step "Система"
apt-get update -qq
apt-get install -y -qq ca-certificates curl git ufw >/dev/null
ok "$(. /etc/os-release; echo "$PRETTY_NAME"), ядер: $(nproc), память: $(free -m | awk '/Mem/{print $2}') МБ"

step "Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh >/dev/null 2>&1
fi
systemctl enable --now docker >/dev/null 2>&1 || true
ok "$(docker --version)"
# логи контейнеров не должны съесть диск
mkdir -p /etc/docker
[ -f /etc/docker/daemon.json ] || { echo '{"log-driver":"json-file","log-opts":{"max-size":"10m","max-file":"3"}}' > /etc/docker/daemon.json; systemctl restart docker; }

step "Файл подкачки"
if ! swapon --show | grep -q .; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
ok "swap: $(free -m | awk '/Swap/{print $2}') МБ"

step "Файрвол"
ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null
ok "открыты 22, 80, 443"

step "Токен бота"
mkdir -p "$APP"; touch "$APP/.env"; chmod 600 "$APP/.env"
if ! grep -q '^TELEGRAM_BOT_TOKEN=.' "$APP/.env"; then
  printf 'Вставьте токен бота от @BotFather (символы не отображаются) и нажмите Enter: '
  read -rs TOKEN < /dev/tty; echo
  TOKEN="$(printf '%s' "$TOKEN" | tr -d '[:space:]')"
  [ -n "$TOKEN" ] && echo "TELEGRAM_BOT_TOKEN=$TOKEN" >> "$APP/.env"
fi
grep -q '^TELEGRAM_BOT_TOKEN=.' "$APP/.env" && ok "сохранён в $APP/.env (виден только root)" || warn "токен не задан — можно запустить скрипт ещё раз"

step "Telegram API"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 https://api.telegram.org/ || true)
if [ "$code" = "000" ]; then warn "api.telegram.org НЕДОСТУПЕН с этого сервера"; else ok "api.telegram.org доступен (HTTP $code)"; fi
TOKEN="$(grep '^TELEGRAM_BOT_TOKEN=' "$APP/.env" | cut -d= -f2- || true)"
if [ -n "$TOKEN" ] && [ "$code" != "000" ]; then
  me=$(curl -s --max-time 15 "https://api.telegram.org/bot$TOKEN/getMe" || true)
  if printf '%s' "$me" | grep -q '"ok":true'; then ok "бот: @$(printf '%s' "$me" | sed -n 's/.*"username":"\([^"]*\)".*/\1/p')"
  else warn "Telegram не принял токен — проверьте его и запустите скрипт ещё раз"; sed -i '/^TELEGRAM_BOT_TOKEN=/d' "$APP/.env"; fi
fi

step "Автообновление из GitHub"
if [ -d "$APP/src/.git" ]; then git -C "$APP/src" fetch -q origin "$BRANCH" && git -C "$APP/src" checkout -q -B "$BRANCH" FETCH_HEAD
else git clone -q --depth 20 -b "$BRANCH" "$REPO" "$APP/src"; fi
echo "$BRANCH" > "$APP/branch"
cat > /usr/local/bin/todate-update <<'SH'
#!/usr/bin/env bash
# Забирает свежую версию из GitHub и, если что-то изменилось, перезапускает сервер
set -euo pipefail
APP=/opt/todate; BR="$(cat $APP/branch)"
cd "$APP/src"
old=$(git rev-parse HEAD)
git fetch -q --depth 20 origin "$BR"
new=$(git rev-parse FETCH_HEAD)
[ "$old" = "$new" ] && [ -f "$APP/deployed" ] && exit 0
git reset -q --hard FETCH_HEAD
if [ -x server/deploy.sh ]; then server/deploy.sh && echo "$new" > "$APP/deployed"; else echo "$new" > "$APP/deployed"; fi
SH
chmod +x /usr/local/bin/todate-update
cat > /etc/systemd/system/todate-update.service <<'U'
[Unit]
Description=To Date: обновление из GitHub
After=network-online.target docker.service
[Service]
Type=oneshot
ExecStart=/usr/local/bin/todate-update
U
cat > /etc/systemd/system/todate-update.timer <<'U'
[Unit]
Description=To Date: проверка обновлений каждые 2 минуты
[Timer]
OnBootSec=1min
OnUnitActiveSec=2min
[Install]
WantedBy=timers.target
U
systemctl daemon-reload
systemctl enable --now todate-update.timer >/dev/null 2>&1
ok "сервер проверяет ветку $BRANCH каждые 2 минуты"

step "Вход по SSH"
if [ -s /root/.ssh/authorized_keys ]; then
  printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\n' > /etc/ssh/sshd_config.d/00-todate.conf
  sshd -t && (systemctl reload ssh 2>/dev/null || systemctl reload sshd)
  ok "есть SSH-ключ — вход по паролю отключён"
else
  warn "SSH-ключа нет — вход по паролю оставлен. Обязательно смените пароль командой: passwd"
fi

printf '\n\033[1mГотово. Скопируйте всё, что выше, и пришлите в чат.\033[0m\n'
