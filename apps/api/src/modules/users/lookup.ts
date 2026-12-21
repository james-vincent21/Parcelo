import { ObjectId } from "mongodb";
import type { RiderStatus, UserRole } from "@parcelo/shared";
import { db } from "../../lib/mongo";

/** The fields other modules need from a Better Auth user document. */
export type UserCard = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  role: UserRole;
  riderStatus: RiderStatus | null;
};

type UserDoc = {
  _id: ObjectId;
  emailVerified?: boolean;
  banned?: boolean;
  banReason?: string | null;
  createdAt?: Date;
  name: string;
  email: string;
  phone?: string | null;
  image?: string | null;
  role?: string;
  riderStatus?: string | null;
};

const users = () => db.collection<UserDoc>("user");

const PROJECTION = { name: 1, email: 1, phone: 1, image: 1, role: 1, riderStatus: 1 } as const;

function toCard(doc: UserDoc): UserCard {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    email: doc.email,
    phone: doc.phone ?? null,
    image: doc.image ?? null,
    role: (doc.role ?? "customer") as UserRole,
    riderStatus: (doc.riderStatus ?? null) as RiderStatus | null,
  };
}

/**
 * Users by id, read straight from MongoDB. Use this, not the session, for
 * anything Parcelo staff can change (such as a rider's approval): the session
 * is cached and can be minutes old.
 */
export async function findUsers(ids: string[]): Promise<Map<string, UserCard>> {
  const objectIds = [...new Set(ids)].filter(ObjectId.isValid).map((id) => new ObjectId(id));
  if (objectIds.length === 0) return new Map();
  const docs = await users()
    .find({ _id: { $in: objectIds } }, { projection: PROJECTION })
    .toArray();
  return new Map(docs.map((doc) => [doc._id.toHexString(), toCard(doc)]));
}

export async function findUser(id: string): Promise<UserCard | null> {
  return (await findUsers([id])).get(id) ?? null;
}

export async function findUserByEmail(email: string): Promise<UserCard | null> {
  const doc = await users().findOne(
    { email: email.trim().toLowerCase() },
    { projection: PROJECTION },
  );
  return doc ? toCard(doc) : null;
}

/** Every rider account, newest first, with when they joined. */
export async function listRiderUsers(): Promise<(UserCard & { createdAt: Date })[]> {
  const docs = await users()
    .find({ role: "rider" }, { projection: { ...PROJECTION, createdAt: 1 } })
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();
  return docs.map((doc) => ({
    ...toCard(doc),
    createdAt: (doc as UserDoc & { createdAt?: Date }).createdAt ?? doc._id.getTimestamp(),
  }));
}

/**
 * Makes these accounts admins (ADMIN_EMAILS), if they exist. Run at
 * start-up; new sign-ups with these emails become admins as they're created.
 */
export async function promoteAdmins(emails: string[]): Promise<number> {
  if (emails.length === 0) return 0;
  const result = await users().updateMany(
    { email: { $in: emails }, role: { $ne: "admin" } },
    { $set: { role: "admin", riderStatus: null, updatedAt: new Date() } },
  );
  return result.modifiedCount;
}

export type UserRow = UserCard & {
  emailVerified: boolean;
  banned: boolean;
  banReason: string | null;
  createdAt: Date;
};

/** Every account for the admin users list, newest first, optionally filtered. */
export async function listUsers(options: {
  role?: string;
  q?: string;
  limit?: number;
}): Promise<UserRow[]> {
  const filter: Record<string, unknown> = {};
  if (options.role)
    filter.role = options.role === "customer" ? { $in: ["customer", null] } : options.role;
  if (options.q) {
    const q = options.q
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .slice(0, 80);
    filter.$or = [{ name: { $regex: q, $options: "i" } }, { email: { $regex: q, $options: "i" } }];
  }
  const docs = await users()
    .find(filter, {
      projection: { ...PROJECTION, emailVerified: 1, banned: 1, banReason: 1, createdAt: 1 },
    })
    .sort({ createdAt: -1 })
    .limit(Math.min(options.limit ?? 300, 500))
    .toArray();
  return docs.map((doc) => ({
    ...toCard(doc),
    emailVerified: doc.emailVerified === true,
    banned: doc.banned === true,
    banReason: doc.banReason ?? null,
    createdAt: doc.createdAt ?? doc._id.getTimestamp(),
  }));
}

/** Bans or unbans an account. Staff only; sessions are ended separately. */
export async function setBanned(id: string, banned: boolean, reason: string | null): Promise<void> {
  await users().updateOne(
    { _id: new ObjectId(id) },
    { $set: { banned, banReason: banned ? reason : null, updatedAt: new Date() } },
  );
}

/** Approves, holds or suspends a rider. Staff only (see scripts/rider-status.ts). */
export async function setRiderStatus(id: string, status: RiderStatus): Promise<void> {
  await users().updateOne(
    { _id: new ObjectId(id), role: "rider" },
    { $set: { riderStatus: status, updatedAt: new Date() } },
  );
}

/** Every staff account, oldest first. */
export async function listAdmins(): Promise<UserCard[]> {
  const docs = await users()
    .find({ role: "admin" }, { projection: PROJECTION })
    .sort({ _id: 1 })
    .limit(200)
    .toArray();
  return docs.map(toCard);
}

/**
 * Makes an account staff, or a customer again. Staff only; sessions are
 * ended separately (the session caches the role).
 */
export async function setAdmin(id: string, admin: boolean): Promise<void> {
  await users().updateOne(
    { _id: new ObjectId(id) },
    {
      $set: admin
        ? { role: "admin", riderStatus: null, updatedAt: new Date() }
        : { role: "customer", riderStatus: null, updatedAt: new Date() },
    },
  );
}

/** How many accounts there are, for the admin "new users" badge. */
export function countUsers(): Promise<number> {
  return users().estimatedDocumentCount();
}
