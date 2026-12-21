import { db } from "../../lib/mongo";

/**
 * Invitations to join Parcelo staff, for emails with no account yet: an
 * account created with an invited email (signing up, or Google) is an
 * admin from the start. Email sign-ups still can't sign in before they
 * verify the address, so only its owner can use an invitation. Keyed by
 * the email in lower case; expired ones are removed by MongoDB.
 *
 * Kept apart from the rest of the users module so the auth hooks can read
 * it without importing the module's router.
 */
export const ADMIN_INVITE_DAYS = 7;

export type AdminInviteDoc = {
  _id: string;
  invitedBy: string;
  createdAt: Date;
  expiresAt: Date;
};

const invites = () => db.collection<AdminInviteDoc>("admin_invites");

export async function ensureAdminInviteIndexes(): Promise<void> {
  await invites().createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
}

const key = (email: string) => email.trim().toLowerCase();

/** Invites (or invites again, for another week) this email. */
export async function saveAdminInvite(email: string, invitedBy: string): Promise<AdminInviteDoc> {
  const now = new Date();
  const doc: AdminInviteDoc = {
    _id: key(email),
    invitedBy,
    createdAt: now,
    expiresAt: new Date(now.getTime() + ADMIN_INVITE_DAYS * 24 * 3600_000),
  };
  await invites().replaceOne({ _id: doc._id }, doc, { upsert: true });
  return doc;
}

/** Invitations still open, newest first. */
export function listAdminInvites(): Promise<AdminInviteDoc[]> {
  return invites()
    .find({ expiresAt: { $gt: new Date() } })
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();
}

/** Whether this email has an open invitation. */
export async function hasAdminInvite(email: string): Promise<boolean> {
  return (await invites().countDocuments({ _id: key(email), expiresAt: { $gt: new Date() } })) > 0;
}

/** Removes an invitation (used, or cancelled). True if there was one. */
export async function deleteAdminInvite(email: string): Promise<boolean> {
  return (await invites().deleteOne({ _id: key(email) })).deletedCount > 0;
}
