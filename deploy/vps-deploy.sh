#!/usr/bin/env bash
# Sets up and updates Parcelo (web + API) on an Ubuntu or Debian VPS.
# It runs ON THE SERVER, on the code in $APP_DIR. From your computer,
# deploy/push.sh copies the code there and runs this for you.
#
# What it sets up:
# - Node.js 24, pnpm (corepack) and pm2 (keeps both apps running, restarts
#   them on reboot); Redis on 127.0.0.1 only.
# - The API (apps/api) on 127.0.0.1:4000 and the web app (apps/web) on
#   127.0.0.1:3000, behind nginx: /api/* and /socket.io/* go to the API,
#   everything else to the web app, all on one domain.
# - HTTPS from Let's Encrypt for $DOMAIN and $APEX. Until both names point at
#   this server, the site answers on plain HTTP and a timer retries the
#   certificate every 10 minutes; once it's issued, http:// and $APEX
#   redirect to https://$DOMAIN.
#
# Secrets live only on the server, in apps/api/.env (MongoDB, Supabase,
# Gmail, Google sign-in). The first run stops and says so if it's missing.
# Safe to run again: it rebuilds and reloads.
#
#   bash deploy/vps-deploy.sh              everything
#   bash deploy/vps-deploy.sh --nginx-only rewrite the nginx config (HTTP or HTTPS)
set -euo pipefail

DOMAIN="${DOMAIN:-www.parcelo.uk}"
APEX="${APEX:-parcelo.uk}"
APP_DIR="${APP_DIR:-/var/www/parcelo}"
NODE_MAJOR=24
WEBROOT=/var/www/certbot
CERT_DIR="/etc/letsencrypt/live/$DOMAIN"

log() { printf '\n\033[1;31m==>\033[0m \033[1m%s\033[0m\n' "$*"; }
fail() { printf '\n\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }

# nginx: HTTPS once the certificate exists, plain HTTP before that.
write_nginx() {
  mkdir -p "$WEBROOT"
  cat >/etc/nginx/snippets/parcelo-app.conf <<'NGINX'
client_max_body_size 5m;

# API and sign-in (Better Auth lives under /api/auth).
location /api/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

# Live updates: offers, status, chat, admin board.
location /socket.io/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 1h;
    proxy_send_timeout 1h;
}

location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
NGINX

  if [ -f "$CERT_DIR/fullchain.pem" ]; then
    cat >/etc/nginx/sites-available/parcelo <<NGINX
# Plain HTTP: certificate checks, then everything to https://$DOMAIN.
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name $DOMAIN $APEX _;
    location /.well-known/acme-challenge/ { root $WEBROOT; }
    location / { return 301 https://$DOMAIN\$request_uri; }
}

# $APEX -> $DOMAIN
server {
    # nginx 1.24 (Ubuntu 24.04) has no "http2 on;": HTTP/2 goes on listen.
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name $APEX;
    ssl_certificate $CERT_DIR/fullchain.pem;
    ssl_certificate_key $CERT_DIR/privkey.pem;
    return 301 https://$DOMAIN\$request_uri;
}

server {
    listen 443 ssl http2 default_server;
    listen [::]:443 ssl http2 default_server;
    server_name $DOMAIN;
    ssl_certificate $CERT_DIR/fullchain.pem;
    ssl_certificate_key $CERT_DIR/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    add_header Strict-Transport-Security "max-age=31536000" always;
    include snippets/parcelo-app.conf;
}
NGINX
  else
    cat >/etc/nginx/sites-available/parcelo <<NGINX
# No certificate yet: the site on plain HTTP, and the certificate check path.
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name $DOMAIN $APEX _;
    location /.well-known/acme-challenge/ { root $WEBROOT; }
    include snippets/parcelo-app.conf;
}
NGINX
  fi
  ln -sf /etc/nginx/sites-available/parcelo /etc/nginx/sites-enabled/parcelo
  rm -f /etc/nginx/sites-enabled/default
  nginx -t
  systemctl enable --now nginx
  systemctl reload nginx
}

[ "$(id -u)" -eq 0 ] || fail "Run this as root."
if [ "${1:-}" = "--nginx-only" ]; then
  write_nginx
  exit 0
fi

. /etc/os-release
case " ${ID:-} ${ID_LIKE:-} " in
  *" debian "* | *" ubuntu "*) ;;
  *) fail "This script needs Ubuntu or Debian (found ${PRETTY_NAME:-unknown})." ;;
esac
[ -f "$APP_DIR/pnpm-workspace.yaml" ] || fail "No Parcelo code in $APP_DIR. Run deploy/push.sh from your computer."

export DEBIAN_FRONTEND=noninteractive
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0

log "Installing system packages"
apt-get update -y
apt-get install -y ca-certificates curl git nginx redis-server certbot dnsutils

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

log "Redis (this server only)"
sed -i 's/^#\?\s*bind .*/bind 127.0.0.1 -::1/' /etc/redis/redis.conf
sed -i 's/^#\?\s*supervised .*/supervised systemd/' /etc/redis/redis.conf
systemctl enable redis-server
systemctl restart redis-server
redis-cli ping | grep -q PONG || fail "Redis didn't start."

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

log "Checking settings"
API_ENV="$APP_DIR/apps/api/.env"
[ -f "$API_ENV" ] || fail "Missing $API_ENV. Copy apps/api/.env.example there and fill it in for
production (NODE_ENV=production, WEB_ORIGIN and BETTER_AUTH_URL = https://$DOMAIN,
REDIS_URL=redis://127.0.0.1:6379/0, a new BETTER_AUTH_SECRET), then run this again."
chmod 600 "$API_ENV"
grep -q '^NODE_ENV=production' "$API_ENV" || fail "$API_ENV must say NODE_ENV=production."

# Pages, API and live updates all come from this one domain.
# NEXT_PUBLIC_* values are fixed at build time.
cat >"$APP_DIR/apps/web/.env.production.local" <<EOF
NEXT_PUBLIC_SITE_URL=https://$DOMAIN
NEXT_PUBLIC_API_URL=https://$DOMAIN/api/v1
NEXT_PUBLIC_SOCKET_URL=https://$DOMAIN
API_ORIGIN=http://127.0.0.1:4000
EOF

log "Installing dependencies and building"
cd "$APP_DIR"
pnpm install --frozen-lockfile
pnpm --filter @parcelo/api build
log "Applying database migrations (Postgres)"
(cd apps/api && pnpm exec prisma migrate deploy)
pnpm --filter @parcelo/web build

log "Starting the API and the web app with pm2"
pm2 delete parcelo-web parcelo-api >/dev/null 2>&1 || true
pm2 start "$APP_DIR/deploy/ecosystem.config.cjs"
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null

log "Configuring nginx"
write_nginx
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 'Nginx Full'
fi

log "HTTPS certificate"
# Asks Let's Encrypt for a certificate once both names point here, then
# switches nginx to HTTPS. Run now, and every 10 minutes by a timer.
cat >/usr/local/bin/parcelo-ssl <<SSL
#!/usr/bin/env bash
set -euo pipefail
[ -f "$CERT_DIR/fullchain.pem" ] && exit 0
me=\$(curl -fsS4 --max-time 10 https://api.ipify.org || hostname -I | awk '{print \$1}')
for name in $DOMAIN $APEX; do
  ips=\$(dig +short A "\$name" @1.1.1.1 | grep -E '^[0-9.]+\$' || true)
  if ! printf '%s\n' "\$ips" | grep -qx "\$me"; then
    echo "\$name points to [\$(echo \$ips)], not this server (\$me). Waiting for DNS."
    exit 0
  fi
done
certbot certonly --webroot -w $WEBROOT -d $DOMAIN -d $APEX \\
  --agree-tos --register-unsafely-without-email -n \\
  --deploy-hook "systemctl reload nginx"
DOMAIN=$DOMAIN APEX=$APEX APP_DIR=$APP_DIR bash $APP_DIR/deploy/vps-deploy.sh --nginx-only
echo "HTTPS is on: https://$DOMAIN/"
SSL
chmod 700 /usr/local/bin/parcelo-ssl

cat >/etc/systemd/system/parcelo-ssl.service <<UNIT
[Unit]
Description=Get the HTTPS certificate for $DOMAIN once DNS points here
[Service]
Type=oneshot
ExecStart=/usr/local/bin/parcelo-ssl
UNIT
cat >/etc/systemd/system/parcelo-ssl.timer <<UNIT
[Unit]
Description=Retry the HTTPS certificate for $DOMAIN every 10 minutes
[Timer]
OnBootSec=2min
OnUnitActiveSec=10min
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now parcelo-ssl.timer
/usr/local/bin/parcelo-ssl || echo "Certificate not issued yet; the timer keeps trying."

log "Checking the site"
sleep 5
api=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4000/health)
web=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/)
[ "$api" = "200" ] || fail "The API answered HTTP $api. See: pm2 logs parcelo-api"
[ "$web" = "200" ] || fail "The web app answered HTTP $web. See: pm2 logs parcelo-web"
if [ -f "$CERT_DIR/fullchain.pem" ]; then
  echo "Parcelo is live at https://$DOMAIN/"
else
  echo "Parcelo runs on this server. Point $APEX and $DOMAIN (A records) at $(hostname -I | awk '{print $1}');"
  echo "HTTPS turns on by itself within 10 minutes of that: https://$DOMAIN/"
fi
