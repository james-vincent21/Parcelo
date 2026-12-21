import {
  PARCEL_STATUSES,
  SOCKET_EVENTS,
  type AdminOverview,
  type AdminParcel,
  type AdminRider,
  type AdminUser,
  type AuthEvent,
  type ParcelStatus,
  type RiderState,
  type RiderStatus,
} from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { prisma } from "../../lib/prisma";
import { countAuthEvents, lastLogins, listAuthEvents, revokeUserSessions } from "../auth";
import {
  afterStatusChange,
  assignRider,
  clearLocation,
  goOffline,
  kickDispatch,
  riderLocations,
  settleCod,
  updateParcelStatus,
  type StatusTarget,
} from "../dispatch";
import { assignError, cancelParcel, statusError, viewParcels } from "../parcels";
import { getPricing } from "../pricing";
import { emitToAdmins, emitToUser } from "../realtime";
import { unreadForStaff } from "../support";
import { parcelHistory } from "../tracking";
import {
  countUsers,
  findUser,
  findUsers,
  listRiderUsers,
  listUsers,
  setBanned,
  setRiderStatus,
} from "../users";

/** Parcelo staff: the whole board. */
const NO_RIDER_ALERT_MINUTES = 10;

export async function overview(): Promise<AdminOverview> {
  const [byStatus, riders, riderUsers, waiting, owed, support, pricing, usersTotal, signIns] =
    await Promise.all([
      // Sandbox parcels (TEST API credentials) are left out everywhere here.
      prisma.parcel.groupBy({ by: ["status"], where: { isTest: false }, _count: { _all: true } }),
      prisma.rider.groupBy({ by: ["state"], _count: { _all: true } }),
      listRiderUsers(),
      prisma.parcel.count({
        where: {
          isTest: false,
          status: "PENDING",
          createdAt: { lt: new Date(Date.now() - NO_RIDER_ALERT_MINUTES * 60_000) },
        },
      }),
      prisma.parcel.aggregate({
        where: { status: "DELIVERED", codCollectedAt: { not: null }, codSettledAt: null },
        _sum: { codPence: true },
      }),
      unreadForStaff(),
      getPricing(),
      countUsers(),
      countAuthEvents(),
    ]);
  const parcels = Object.fromEntries(PARCEL_STATUSES.map((status) => [status, 0])) as Record<
    ParcelStatus,
    number
  >;
  for (const group of byStatus) parcels[group.status] = group._count._all;
  const state = (s: RiderState) => riders.find((group) => group.state === s)?._count._all ?? 0;
  return {
    parcels,
    riders: {
      approved: riderUsers.filter((rider) => rider.riderStatus === "approved").length,
      pending: riderUsers.filter((rider) => (rider.riderStatus ?? "pending") === "pending").length,
      online: state("AVAILABLE") + state("BUSY"),
      busy: state("BUSY"),
    },
    waitingTooLong: waiting,
    codOwedPence: owed._sum.codPence ?? 0,
    supportUnread: support,
    freeDelivery: pricing.free,
    usersTotal,
    signInsTotal: signIns,
  };
}

/* ------------------------------------------------------------------ */
/* Riders: who is online, and what each is doing                        */
/* ------------------------------------------------------------------ */

export async function riders(): Promise<AdminRider[]> {
  const users = await listRiderUsers();
  const ids = users.map((user) => user.id);
  const [rows, delivered, owed, jobs, offers, locations] = await Promise.all([
    prisma.rider.findMany({
      where: { id: { in: ids } },
      select: { id: true, state: true, onlineUntil: true },
    }),
    prisma.parcel.groupBy({
      by: ["riderId"],
      where: { riderId: { in: ids }, status: "DELIVERED" },
      _count: { _all: true },
    }),
    prisma.parcel.groupBy({
      by: ["riderId"],
      where: {
        riderId: { in: ids },
        status: "DELIVERED",
        codCollectedAt: { not: null },
        codSettledAt: null,
      },
      _sum: { codPence: true },
    }),
    prisma.parcel.findMany({
      where: { riderId: { in: ids }, status: { in: ["ASSIGNED", "PICKED_UP", "IN_TRANSIT"] } },
      select: { riderId: true, trackingCode: true, status: true },
    }),
    prisma.parcelOffer.findMany({
      where: { riderId: { in: ids }, status: "PENDING", expiresAt: { gt: new Date() } },
      select: {
        riderId: true,
        expiresAt: true,
        distanceKm: true,
        parcel: { select: { trackingCode: true } },
      },
    }),
    riderLocations(ids),
  ]);
  const row = new Map(rows.map((r) => [r.id, r]));
  const done = new Map(delivered.map((group) => [group.riderId, group._count._all]));
  const cash = new Map(owed.map((group) => [group.riderId, group._sum.codPence ?? 0]));
  const job = new Map(jobs.map((j) => [j.riderId, j]));
  const offer = new Map(offers.map((o) => [o.riderId, o]));

  return users.map((user) => {
    const r = row.get(user.id);
    const state: RiderState = r?.state ?? "OFFLINE";
    const location = state === "OFFLINE" ? undefined : locations.get(user.id);
    const current = job.get(user.id);
    const open = offer.get(user.id);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      image: user.image,
      status: (user.riderStatus ?? "pending") as AdminRider["status"],
      state,
      onlineUntil: state === "OFFLINE" ? null : (r?.onlineUntil?.toISOString() ?? null),
      location: location
        ? {
            mode: location.mode,
            label: location.label,
            updatedAt: location.updatedAt.toISOString(),
            lat: location.lat,
            lng: location.lng,
          }
        : null,
      job: current
        ? { trackingCode: current.trackingCode, status: current.status as ParcelStatus }
        : null,
      offer: open
        ? {
            trackingCode: open.parcel.trackingCode,
            expiresAt: open.expiresAt.toISOString(),
            distanceKm: open.distanceKm,
          }
        : null,
      delivered: done.get(user.id) ?? 0,
      codOwedPence: cash.get(user.id) ?? 0,
      memberSince: user.createdAt.toISOString(),
    };
  });
}

/** Approves, holds or suspends a rider. A suspended rider is taken offline. */
export async function setStatus(riderId: string, status: RiderStatus): Promise<void> {
  const user = await findUser(riderId);
  if (!user || user.role !== "rider") throw HttpError.notFound("Rider not found.");
  await setRiderStatus(riderId, status);
  if (status !== "approved") await takeOffline(riderId);
  emitToUser(riderId, SOCKET_EVENTS.RIDER_SYNC);
  // Their page shows the new status without a reload.
  emitToUser(riderId, SOCKET_EVENTS.ACCOUNT_SYNC, {});
  emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
}

/** A free rider goes offline now; one on a job finishes it first. */
export async function takeOffline(riderId: string) {
  const result = await goOffline(riderId);
  if (result.ok) await clearLocation(riderId);
  if (result.withdrawnParcelId) kickDispatch();
}

export async function settle(riderId: string) {
  const result = await settleCod(riderId);
  emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
  return result;
}

/* ------------------------------------------------------------------ */
/* Users: everyone, ban and unban, sign-in log                          */
/* ------------------------------------------------------------------ */

export async function users(options: { role?: string; q?: string }): Promise<AdminUser[]> {
  const rows = await listUsers(options);
  const logins = await lastLogins(rows.map((row) => row.id));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    image: row.image,
    role: row.role,
    riderStatus: row.riderStatus,
    emailVerified: row.emailVerified,
    banned: row.banned,
    banReason: row.banReason,
    lastLoginAt: logins.get(row.id)?.toISOString() ?? null,
    memberSince: row.createdAt.toISOString(),
  }));
}

/**
 * Bans an account: it can't sign in again, every session ends now, and a
 * rider goes offline (after their current job, if they're on one).
 */
export async function ban(adminId: string, userId: string, reason: string | null): Promise<void> {
  const user = await findUser(userId);
  if (!user) throw HttpError.notFound("User not found.");
  if (user.role === "admin" || userId === adminId) {
    throw new HttpError(400, "CANT_BAN_ADMIN", "Staff accounts can't be banned here.");
  }
  await setBanned(userId, true, reason);
  if (user.role === "rider") {
    await setRiderStatus(userId, "suspended");
    await takeOffline(userId);
  }
  await revokeUserSessions(userId);
  emitToUser(userId, SOCKET_EVENTS.ACCOUNT_SYNC, { banned: true });
  emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
}

/** Lifts a ban. A rider stays suspended until staff approve them again. */
export async function unban(userId: string): Promise<void> {
  const user = await findUser(userId);
  if (!user) throw HttpError.notFound("User not found.");
  await setBanned(userId, false, null);
  emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
}

export async function authEvents(options: {
  userId?: string;
  limit?: number;
}): Promise<AuthEvent[]> {
  const docs = await listAuthEvents(options);
  const people = await findUsers(docs.map((doc) => doc.userId));
  return docs.map((doc) => {
    const person = people.get(doc.userId);
    return {
      id: doc._id.toHexString(),
      type: doc.type,
      userId: doc.userId,
      name: person?.name ?? null,
      email: person?.email ?? null,
      role: person?.role ?? null,
      ip: doc.ip,
      userAgent: doc.userAgent,
      at: doc.at.toISOString(),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Parcels                                                              */
/* ------------------------------------------------------------------ */

export async function parcels(options: {
  status?: ParcelStatus;
  q?: string;
  limit?: number;
}): Promise<AdminParcel[]> {
  const q = options.q?.trim().toUpperCase();
  const rows = await prisma.parcel.findMany({
    where: {
      isTest: false,
      ...(options.status ? { status: options.status } : {}),
      ...(q
        ? {
            OR: [
              { trackingCode: { contains: q } },
              { pickupPostcode: { contains: q, mode: "insensitive" } },
              { dropPostcode: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(options.limit ?? 100, 300),
  });
  const [views, customers] = await Promise.all([
    viewParcels(rows, { id: "admin", role: "admin" }),
    findUsers(rows.map((row) => row.customerId)),
  ]);
  return views.map((view, i) => {
    const row = rows[i]!;
    const customer = customers.get(row.customerId);
    return {
      ...view,
      customer: customer ? { id: customer.id, name: customer.name, email: customer.email } : null,
      riderId: row.riderId,
      noRiderAlert: !!row.noRiderAlertAt,
    };
  });
}

/** Staff give a waiting parcel to a free rider by hand: same transaction as accepting. */
export async function assign(adminId: string, parcelId: string, riderId: string): Promise<void> {
  const result = await assignRider(parcelId, riderId);
  if (!result.ok) throw assignError(result);
  await afterStatusChange({
    parcelId,
    from: "PENDING",
    to: "ASSIGNED",
    actor: { role: "admin", id: adminId },
    note: "assigned by staff",
  });
}

/**
 * Staff move a parcel along its path (or cancel it). The same rules as for
 * riders and customers: forward only, from the state it's in now. Staff can
 * confirm delivery without the code.
 */
export async function setParcelStatus(
  adminId: string,
  parcelId: string,
  to: StatusTarget,
  note?: string,
) {
  if (to === "CANCELLED") return cancelParcel({ role: "admin", id: adminId }, parcelId, note);
  const actor = { role: "admin" as const, id: adminId };
  const result = await updateParcelStatus(parcelId, to, actor, {
    override: true,
    codCollected: true,
  });
  if (!result.ok) throw statusError(result);
  await afterStatusChange({
    parcelId,
    from: result.from,
    to,
    actor,
    note: note ?? "updated by staff",
  });
  if (to === "DELIVERED") kickDispatch();
  return null;
}

export async function history(parcelId: string) {
  return parcelHistory(parcelId);
}
