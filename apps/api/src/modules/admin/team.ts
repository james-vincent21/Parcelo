import { z } from "zod";
import {
  ACTIVE_STATUSES,
  SOCKET_EVENTS,
  type AddAdminResult,
  type AdminTeam,
} from "@parcelo/shared";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { sendMailInBackground } from "../../lib/mailer";
import { prisma } from "../../lib/prisma";
import { isBanned, lastLogins, revokeUserSessions } from "../auth";
import { emitToAdmins, emitToUser } from "../realtime";
import {
  deleteAdminInvite,
  findUser,
  findUserByEmail,
  findUsers,
  listAdminInvites,
  listAdmins,
  saveAdminInvite,
  setAdmin,
} from "../users";
import { takeOffline } from "./admin.service";
import { adminInviteEmail, adminPromotedEmail, adminRemovedEmail } from "./emails";

/**
 * Parcelo staff, managed from the admin panel: any admin can make another
 * account an admin by email (or invite an email with no account yet), and
 * take it away again. Admins set in the server's ADMIN_EMAILS stay admins:
 * they're promoted again at every start, so the panel can't remove them.
 * A role change ends the person's sessions, because sessions cache the role.
 */

export type Staff = { id: string; name: string };

const emailSchema = z.string().trim().toLowerCase().email().max(200);

const fromConfig = (email: string) => env.ADMIN_EMAILS.includes(email.toLowerCase());

export async function team(viewerId: string): Promise<AdminTeam> {
  const [admins, invites] = await Promise.all([listAdmins(), listAdminInvites()]);
  const [logins, inviters] = await Promise.all([
    lastLogins(admins.map((admin) => admin.id)),
    findUsers(invites.map((invite) => invite.invitedBy)),
  ]);
  return {
    admins: admins.map((admin) => ({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      image: admin.image,
      lastLoginAt: logins.get(admin.id)?.toISOString() ?? null,
      fromConfig: fromConfig(admin.email),
      you: admin.id === viewerId,
    })),
    invites: invites.map((invite) => ({
      email: invite._id,
      invitedBy: inviters.get(invite.invitedBy)?.name ?? null,
      createdAt: invite.createdAt.toISOString(),
      expiresAt: invite.expiresAt.toISOString(),
    })),
  };
}

/**
 * Makes the account with this email an admin, or invites the email if it
 * has no account. The person is emailed either way.
 */
export async function addAdmin(by: Staff, rawEmail: unknown): Promise<AddAdminResult> {
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) throw new HttpError(400, "INVALID_EMAIL", "Enter a valid email address.");
  const email = parsed.data;

  const user = await findUserByEmail(email);
  if (!user) {
    await saveAdminInvite(email, by.id);
    sendMailInBackground(adminInviteEmail({ to: email, by: by.name }));
    emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
    return { result: "invited", email };
  }

  if (user.role === "admin") {
    throw new HttpError(409, "ALREADY_ADMIN", `${user.name} is already an admin.`);
  }
  if (await isBanned(user.id)) {
    throw new HttpError(409, "USER_BANNED", "This account is banned. Unban it first.");
  }
  if (user.role === "rider") {
    const onJob = await prisma.parcel.count({
      where: { riderId: user.id, status: { in: [...ACTIVE_STATUSES] } },
    });
    if (onJob > 0) {
      throw new HttpError(
        409,
        "RIDER_ON_JOB",
        `${user.name} is on a delivery. Try again once it's finished.`,
      );
    }
    await takeOffline(user.id);
  }

  await setAdmin(user.id, true);
  await deleteAdminInvite(email);
  await revokeUserSessions(user.id);
  emitToUser(user.id, SOCKET_EVENTS.ACCOUNT_SYNC, {});
  emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
  sendMailInBackground(adminPromotedEmail({ to: user.email, name: user.name, by: by.name }));
  return { result: "promoted", email };
}

/** Takes an admin's staff access away: they become a customer and are signed out. */
export async function removeAdmin(by: Staff, userId: string): Promise<void> {
  if (userId === by.id) {
    throw new HttpError(400, "CANT_REMOVE_SELF", "You can't remove your own admin access.");
  }
  const user = await findUser(userId);
  if (!user || user.role !== "admin") throw HttpError.notFound("Admin not found.");
  if (fromConfig(user.email)) {
    throw new HttpError(
      409,
      "ADMIN_FROM_CONFIG",
      "This admin is set in the server's ADMIN_EMAILS. Remove the email there first.",
    );
  }
  await setAdmin(user.id, false);
  await revokeUserSessions(user.id);
  emitToUser(user.id, SOCKET_EVENTS.ACCOUNT_SYNC, {});
  emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
  sendMailInBackground(adminRemovedEmail({ to: user.email, by: by.name }));
}

export async function cancelInvite(rawEmail: string): Promise<void> {
  if (!(await deleteAdminInvite(rawEmail))) throw HttpError.notFound("Invitation not found.");
  emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
}
