import { ObjectId } from "mongodb";
import { logger } from "../../lib/logger";
import { db } from "../../lib/mongo";

/**
 * Sign-ins and sign-outs, in MongoDB, for the admin activity log. Written
 * from the auth hooks; a failure is logged and never blocks signing in.
 */
export type AuthEventDoc = {
  _id: ObjectId;
  type: "LOGIN" | "LOGOUT" | "LOGIN_BLOCKED";
  userId: string;
  ip: string | null;
  userAgent: string | null;
  at: Date;
};

const events = () => db.collection<AuthEventDoc>("auth_events");

export async function ensureAuthEventIndexes(): Promise<void> {
  await events().createIndex({ at: -1 });
  await events().createIndex({ userId: 1, at: -1 });
  // Keep a year of history.
  await events().createIndex(
    { at: 1 },
    { expireAfterSeconds: 365 * 24 * 3600, name: "expire_after_a_year" },
  );
}

let onActivity: (() => void) | null = null;

/** Called after every sign-up, sign-in and sign-out (realtime tells staff). */
export function onAuthActivity(listener: () => void): void {
  onActivity = listener;
}

/** Tells the listener, if any, that accounts changed. */
export function authActivity(): void {
  onActivity?.();
}

export function recordAuthEvent(event: Omit<AuthEventDoc, "_id" | "at">): void {
  events()
    .insertOne({ _id: new ObjectId(), ...event, at: new Date() })
    .then(authActivity)
    .catch((error: unknown) => logger.error({ err: error }, "Auth event not saved"));
}

/** Every sign-in, sign-out and blocked sign-in kept (a year's worth). */
export function countAuthEvents(): Promise<number> {
  return events().estimatedDocumentCount();
}

export async function listAuthEvents(options: {
  userId?: string;
  limit?: number;
}): Promise<AuthEventDoc[]> {
  return events()
    .find(options.userId ? { userId: options.userId } : {})
    .sort({ at: -1 })
    .limit(Math.min(options.limit ?? 200, 500))
    .toArray();
}

/** The latest sign-in of each user, for the admin users list. */
export async function lastLogins(userIds: string[]): Promise<Map<string, Date>> {
  if (userIds.length === 0) return new Map();
  const rows = await events()
    .aggregate<{ _id: string; at: Date }>([
      { $match: { userId: { $in: userIds }, type: "LOGIN" } },
      { $group: { _id: "$userId", at: { $max: "$at" } } },
    ])
    .toArray();
  return new Map(rows.map((row) => [row._id, row.at]));
}

/** Is this account banned? Read fresh from MongoDB at every sign-in. */
export async function isBanned(userId: string): Promise<boolean> {
  if (!ObjectId.isValid(userId)) return false;
  const user = await db
    .collection<{ _id: ObjectId; banned?: boolean }>("user")
    .findOne({ _id: new ObjectId(userId) }, { projection: { banned: 1 } });
  return user?.banned === true;
}
