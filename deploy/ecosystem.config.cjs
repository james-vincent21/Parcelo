/**
 * pm2 processes on the VPS (deploy/vps-deploy.sh starts them):
 *   pm2 ls · pm2 logs parcelo-api · pm2 restart parcelo-web
 * Both listen on 127.0.0.1 only; nginx is the way in.
 */
const path = require("node:path");

const root = path.resolve(__dirname, "..");

module.exports = {
  apps: [
    {
      // Express API + Socket.IO. One process: the dispatcher and the live
      // sockets keep state in memory and Redis.
      name: "parcelo-api",
      cwd: path.join(root, "apps/api"),
      script: "dist/server.js",
      node_args: "--env-file=.env --enable-source-maps",
      max_memory_restart: "800M",
      kill_timeout: 10000,
    },
    {
      name: "parcelo-web",
      cwd: path.join(root, "apps/web"),
      script: "node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 3000",
      env: { NODE_ENV: "production" },
      max_memory_restart: "1G",
    },
  ],
};
