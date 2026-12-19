import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import type pg from "pg";
import { Prisma, PrismaClient } from "../../generated/pg/client";
import { env } from "../config/env";
import { logger } from "./logger";

/**
 * The one Postgres client for the process (Supabase in production), through
 * Prisma with the node-postgres driver.
 *
 * Postgres decides who gets which parcel. Every change to a parcel's status,
 * a rider's availability or an offer is a transaction whose WHERE names the
 * state it expects (see modules/dispatch/transitions.ts).
 *
 * LOCK ORDER, in every transaction: parcels -> parcel_offers -> riders.
 * Always the parcel first, then the rider. Taking them in another order
 * somewhere lets two transactions wait on each other forever (a deadlock).
 */
const isLocal = (url: URL) => ["localhost", "127.0.0.1", "::1"].includes(url.hostname);

function sslOptions(url: URL): pg.PoolConfig["ssl"] {
  if (isLocal(url) || url.searchParams.get("sslmode") === "disable") return false;
  // With Supabase's CA certificate the server is verified; without it the
  // connection is still encrypted.
  if (env.DATABASE_SSL_CA) return { ca: readFileSync(env.DATABASE_SSL_CA, "utf8") };
  return { rejectUnauthorized: false };
}

export function poolConfig(databaseUrl: string): pg.PoolConfig {
  const url = new URL(databaseUrl);
  const ssl = sslOptions(url);
  // SSL comes from `ssl`; an sslmode in the URL would override it.
  url.searchParams.delete("sslmode");
  const remote = !isLocal(url);
  return {
    connectionString: url.toString(),
    ssl,
    application_name: "parcelo-api",
    max: 10,
    // A remote database (Supabase) can be far away: opening a connection
    // takes several round trips (TCP, TLS, login). Allow for a slow network,
    // keep connections alive, and hold idle ones longer so the pool rarely
    // has to open new ones.
    idleTimeoutMillis: remote ? 10 * 60_000 : 30_000,
    connectionTimeoutMillis: remote ? 30_000 : 10_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  };
}

export function createPrisma(databaseUrl: string) {
  return new PrismaClient({
    adapter: new PrismaPg(poolConfig(databaseUrl), {
      schema: "parcelo",
      // A dropped idle connection is replaced on the next query; just note it.
      onPoolError: (error) => logger.warn({ err: error }, "Postgres idle connection dropped"),
    }),
    log: [{ emit: "event", level: "warn" }],
  });
}

export type Db = ReturnType<typeof createPrisma>;
/** A transaction handle: the same API as `prisma`, inside one transaction. */
export type Tx = Prisma.TransactionClient;

export const prisma: Db = createPrisma(env.DATABASE_URL);

/** Postgres codes worth one more try: the transaction was rolled back whole. */
const RETRYABLE_PG = new Set(["40001", "40P01"]); // serialization failure, deadlock

function isRetryable(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return true;
  const text = String((error as { message?: string })?.message ?? "");
  return [...RETRYABLE_PG].some((code) => text.includes(code)) || /deadlock detected/i.test(text);
}

/**
 * Runs `work` in one transaction: all of it commits, or none of it does.
 * Throwing inside `work` rolls back. Retried (twice at most) if Postgres
 * aborted it for a deadlock or serialization failure; with the lock order
 * kept, that should not happen, and the retry logs a warning if it does.
 */
export async function withTransaction<T>(
  work: (tx: Tx) => Promise<T>,
  db: Db = prisma,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.$transaction(work, { maxWait: 15_000, timeout: 15_000 });
    } catch (error) {
      if (attempt < 3 && isRetryable(error)) {
        logger.warn({ attempt, err: error }, "Transaction retried after a deadlock");
        continue;
      }
      throw error;
    }
  }
}

/** True when Postgres refused a duplicate in a unique index (optionally a named one). */
export function isUniqueViolation(error: unknown, target?: string): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return !target || JSON.stringify(error.meta ?? {}).includes(target);
  }
  const text = String((error as { message?: string })?.message ?? "");
  return /23505|duplicate key/.test(text) && (!target || text.includes(target));
}

export async function connectPostgres(): Promise<void> {
  // A far-away database can time out once on a slow network: try a few times.
  for (let attempt = 1; ; attempt++) {
    try {
      await prisma.$queryRaw`select 1`;
      break;
    } catch (error) {
      if (attempt >= 4) throw error;
      logger.warn({ attempt, err: error }, "Postgres not reachable yet, retrying");
      await new Promise((resolve) => setTimeout(resolve, attempt * 2_000));
    }
  }
  // Fail fast if the migrations haven't been applied (pnpm db:deploy).
  const [row] = await prisma.$queryRaw<{ ok: boolean }[]>`
    select to_regclass('parcelo.parcels') is not null as ok`;
  if (!row?.ok)
    throw new Error("Postgres has no Parcelo tables. Run: pnpm --filter @parcelo/api db:deploy");
  logger.info({ host: new URL(env.DATABASE_URL).hostname }, "Postgres connected");
}

export async function pingPostgres(): Promise<boolean> {
  try {
    await prisma.$queryRaw`select 1`;
    return true;
  } catch {
    return false;
  }
}

export async function closePostgres(): Promise<void> {
  await prisma.$disconnect();
}
