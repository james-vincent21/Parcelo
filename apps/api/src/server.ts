import { createApp } from "./app";
import { env } from "./config/env";
import { loadEmailImages } from "./lib/email/images";
import { logger } from "./lib/logger";
import { closeMongo, connectMongo } from "./lib/mongo";
import { closePostgres, connectPostgres } from "./lib/prisma";
import { closeRedis, connectRedis } from "./lib/redis";
import { ensureAuthEventIndexes } from "./modules/auth";
import { ensureChatIndexes } from "./modules/chat";
import { ensureLocationIndexes, startDispatcher, stopDispatcher } from "./modules/dispatch";
import { attachRealtime, closeRealtime } from "./modules/realtime";
import { ensureSupportIndexes } from "./modules/support";
import { ensureTrackingIndexes } from "./modules/tracking";
import { ensureAdminInviteIndexes, promoteAdmins } from "./modules/users";

async function main() {
  // Fail fast: stop now if the email images are missing, and don't take
  // traffic until every store answers.
  loadEmailImages();
  await Promise.all([connectMongo(), connectPostgres(), connectRedis()]);
  await Promise.all([
    ensureLocationIndexes(),
    ensureTrackingIndexes(),
    ensureChatIndexes(),
    ensureSupportIndexes(),
    ensureAuthEventIndexes(),
    ensureAdminInviteIndexes(),
  ]);

  const promoted = await promoteAdmins(env.ADMIN_EMAILS);
  if (promoted > 0) logger.info({ promoted }, "Admin accounts promoted (they must log in again)");

  const server = createApp().listen(env.PORT, env.HOST, () => {
    logger.info(`Parcelo API listening on http://${env.HOST}:${env.PORT}`);
  });
  attachRealtime(server);
  startDispatcher();

  let closing = false;
  const shutdown = (signal: string) => {
    if (closing) return;
    closing = true;
    logger.info({ signal }, "Shutting down");

    // Stop taking new requests, let open ones finish, then close the stores.
    const force = setTimeout(() => {
      logger.error("Shutdown took too long; exiting");
      process.exit(1);
    }, 10_000);
    force.unref();

    stopDispatcher();
    void closeRealtime();
    server.close(async () => {
      await Promise.allSettled([closeMongo(), closePostgres(), closeRedis()]);
      logger.info("Stopped");
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled promise rejection");
  process.exit(1);
});

main().catch((error: unknown) => {
  logger.fatal({ err: error }, "API failed to start");
  process.exit(1);
});
