#!/usr/bin/env bash
# Deploys this working copy to the VPS: copies the code (never .env files,
# node_modules or build output), then runs deploy/vps-deploy.sh there.
#
#   deploy/push.sh                 # root@72.61.207.172, www.parcelo.uk
#   VPS=root@1.2.3.4 deploy/push.sh
#
# The server keeps its own secrets in /var/www/parcelo/apps/api/.env.
set -euo pipefail

VPS="${VPS:-root@72.61.207.172}"
APP_DIR="${APP_DIR:-/var/www/parcelo}"
cd "$(dirname "$0")/.."

echo "==> Copying the code to $VPS:$APP_DIR"
# Secrets never leave this computer: every .env file is excluded (only the
# .env.example templates go). Excluded files on the server are kept.
rsync -az --delete \
  --include '.env.example' --exclude '.env' --exclude '.env.*' \
  --exclude '.git/' --exclude 'node_modules/' --exclude '.next/' --exclude 'dist/' \
  --exclude 'generated/' --exclude '*.log' --exclude '.DS_Store' --exclude 'coverage/' \
  --exclude '.turbo/' \
  ./ "$VPS:$APP_DIR/"

echo "==> Building and starting on the server"
ssh "$VPS" "APP_DIR=$APP_DIR bash $APP_DIR/deploy/vps-deploy.sh"
