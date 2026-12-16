#!/usr/bin/env bash
# Deploys the Parcelo web app (frontend/) to an Ubuntu or Debian VPS.
#
# Run it from your computer, in the repo root:
#   ssh root@<server-ip> 'bash -s' < deploy/vps-deploy.sh
#
# What it sets up: Node.js 24, pnpm (via corepack), pm2 to keep the app running
# and restart it on reboot, and nginx on port 80 in front of the app.
# Safe to run again: later runs pull the latest main, rebuild and reload.
set -euo pipefail

REPO_URL="https://github.com/james-vincent21/Parcelo.git"
BRANCH="main"
APP_DIR="/var/www/parcelo"
APP_NAME="parcelo-web"
APP_PORT=3000
NODE_MAJOR=24

log() { printf '\n\033[1;31m==>\033[0m \033[1m%s\033[0m\n' "$*"; }
fail() { printf '\n\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "Run this as root."
. /etc/os-release
case " ${ID:-} ${ID_LIKE:-} " in
  *" debian "* | *" ubuntu "*) ;;
  *) fail "This script needs Ubuntu or Debian (found ${PRETTY_NAME:-unknown})." ;;
esac

export DEBIAN_FRONTEND=noninteractive
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0

log "Installing system packages"
apt-get update -y
apt-get install -y ca-certificates curl git nginx

if ss -ltnp 'sport = :80' | grep LISTEN | grep -vq nginx; then
  fail "Something other than nginx already uses port 80. Stop it first, then run this again."
fi

if ! command -v node >/dev/null ||
  [ "$(node -p 'process.versions.node.split(".")[0]')" -lt "$NODE_MAJOR" ]; then
  log "Installing Node.js $NODE_MAJOR"
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash -
  apt-get install -y nodejs
fi
corepack enable
command -v pm2 >/dev/null || npm install -g pm2

# A Next.js build needs about 2 GB of memory; add swap on small servers.
mem_kb=$(awk '/MemTotal/ {print $2}' /proc/meminfo)
if [ "$mem_kb" -lt 2000000 ] && [ "$(swapon --noheadings | wc -l)" -eq 0 ]; then
  log "Adding 2 GB of swap for the build"
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi

log "Fetching the latest $BRANCH"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch --depth 1 origin "$BRANCH"
  git -C "$APP_DIR" reset --hard "origin/$BRANCH"
else
  mkdir -p "$(dirname "$APP_DIR")"
  git clone --depth 1 --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR/frontend"

# Created once; edit it on the server when the domain or API is ready,
# then run this script again (NEXT_PUBLIC_* values are fixed at build time).
if [ ! -f .env.production.local ]; then
  server_ip=$(hostname -I | awk '{print $1}')
  cat >.env.production.local <<EOF
NEXT_PUBLIC_SITE_URL=http://${server_ip}
NEXT_PUBLIC_API_URL=http://${server_ip}/api/v1
NEXT_PUBLIC_SOCKET_URL=http://${server_ip}
EOF
fi

log "Installing dependencies and building"
pnpm install --frozen-lockfile
pnpm build

log "Starting the app with pm2"
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 reload "$APP_NAME" --update-env
else
  pm2 start node_modules/next/dist/bin/next --name "$APP_NAME" \
    --cwd "$APP_DIR/frontend" -- start -H 127.0.0.1 -p "$APP_PORT"
fi
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null

log "Configuring nginx"
cat >/etc/nginx/sites-available/parcelo <<'NGINX'
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX
ln -sf /etc/nginx/sites-available/parcelo /etc/nginx/sites-enabled/parcelo
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable --now nginx
systemctl reload nginx

if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 'Nginx Full'
fi

log "Checking the site"
sleep 3
code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1/)
[ "$code" = "200" ] || fail "The site answered HTTP $code. See the logs with: pm2 logs $APP_NAME"
echo "Parcelo is live at http://$(hostname -I | awk '{print $1}')/"
