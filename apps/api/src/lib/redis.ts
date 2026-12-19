import { Redis } from "ioredis";
import type { SecondaryStorage } from "better-auth";
import { env } from "../config/env";
import { logger } from "./logger";

/**
 * The one Redis connection for the process. It holds short-lived data that
 * must expire on its own: OTP codes, resend cooldowns, rate-limit counters and
 * cached sessions.
 */
export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
});

redis.on("error", (error) => logger.error({ err: error }, "Redis error"));

export async function connectRedis(): Promise<void> {
  await redis.connect();
  logger.info("Redis connected");
}

export async function pingRedis(): Promise<boolean> {
  try {
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
}

export async function closeRedis(): Promise<void> {
  await redis.quit();
}

/**
 * INCR that sets the expiry only when it creates the key, in one atomic step,
 * so a counter always expires a fixed time after its first hit.
 */
const INCREMENT_WITH_TTL = `
local value = redis.call("INCR", KEYS[1])
if value == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end
return value`;

export async function incrementWithTtl(key: string, ttlSeconds: number): Promise<number> {
  return Number(await redis.eval(INCREMENT_WITH_TTL, 1, key, ttlSeconds));
}

/**
 * Better Auth's secondary storage, backed by Redis. With it, Better Auth keeps
 * verification values (the OTP codes) and rate-limit counters only in Redis,
 * each with its own expiry, and caches sessions there.
 */
export const authStorage: SecondaryStorage = {
  get: (key) => redis.get(key),
  getAndDelete: (key) => redis.getdel(key),
  increment: (key, ttl) => incrementWithTtl(key, ttl),
  set: async (key, value, ttl) => {
    if (ttl && ttl > 0) await redis.set(key, value, "EX", Math.ceil(ttl));
    else await redis.set(key, value);
  },
  delete: async (key) => {
    await redis.del(key);
  },
};
