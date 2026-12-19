import { Router } from "express";
import { pingMongo } from "../../lib/mongo";
import { pingPostgres } from "../../lib/prisma";
import { pingRedis } from "../../lib/redis";

/**
 * GET /health: for uptime checks and the deploy script. 200 when MongoDB,
 * Postgres and Redis all answer, 503 otherwise.
 */
export const healthRouter = Router();

healthRouter.get("/health", async (_req, res) => {
  const [mongo, postgres, redis] = await Promise.all([pingMongo(), pingPostgres(), pingRedis()]);
  const ok = mongo && postgres && redis;
  res
    .status(ok ? 200 : 503)
    .set("Cache-Control", "no-store")
    .json({
      status: ok ? "ok" : "degraded",
      mongo,
      postgres,
      redis,
      uptime: Math.round(process.uptime()),
    });
});
