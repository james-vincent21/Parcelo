import { OFFER_SECONDS, type ParcelStatus, type RiderState } from "@parcelo/shared";
import { Prisma } from "../../../generated/pg/client";
import { isUniqueViolation, prisma, withTransaction, type Db } from "../../lib/prisma";
import { incrementWithTtl, redis } from "../../lib/redis";

/**
 * Every change to a parcel's status, a rider's availability or an offer.
 *
 * Postgres is the judge. Each change is one transaction, and every UPDATE
 * names the state it expects to move FROM in its WHERE. Never "read, check in
 * JavaScript, then write": between the read and the write someone else can
 * act. When two people act at once, the first to reach the database wins; the
 * other's UPDATE matches 0 rows, the transaction rolls back, and they're told
 * why. No half-done state is ever left behind.
 *
 * ┌──────────────────────────────────────────────────────────────────────┐
 * │ LOCK ORDER, in every transaction: parcels -> parcel_offers -> riders │
 * │ Always the parcel first, then the rider: assign, cancel, reassign,   │
 * │ deliver. Two transactions that lock in opposite orders can deadlock. │
 * └──────────────────────────────────────────────────────────────────────┘
 *
 * Postgres backs this up on its own (prisma/migrations): unique indexes allow
 * one open offer per parcel and per rider, and one active job per rider; a
 * trigger refuses any status jump off the allowed path.
 */

export type Actor = { role: "customer" | "rider" | "admin" | "system"; id: string | null };

/** Rolls a transaction back and carries a normal result out of it. */
class Abort<R> extends Error {
  constructor(readonly result: R) {
    super("transaction aborted");
  }
}

async function abortable<R>(work: () => Promise<R>): Promise<R> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Abort) return error.result as R;
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Assign                                                               */
/* ------------------------------------------------------------------ */

export type AssignFailure = "PARCEL_TAKEN" | "OFFER_EXPIRED" | "RIDER_BUSY";
export type AssignResult = { ok: true } | { ok: false; reason: AssignFailure };

/**
 * Gives a PENDING parcel to an AVAILABLE rider: when a rider accepts their
 * offer (pass `offerId`), or when Parcelo staff assign by hand.
 *
 * Prevents: two riders accepting the same parcel in the same second (only one
 * parcel UPDATE matches status = PENDING), and one rider ending up with two
 * parcels at once (only one rider UPDATE matches state = AVAILABLE).
 */
export async function assignRider(
  parcelId: string,
  riderId: string,
  options: { offerId?: bigint } = {},
  db: Db = prisma,
): Promise<AssignResult> {
  const fail = (reason: AssignFailure) => new Abort<AssignResult>({ ok: false, reason });
  try {
    return await abortable(() =>
      withTransaction(async (tx) => {
        const now = new Date();

        // 1. Parcel first: only one assignment can match PENDING.
        const parcel = await tx.parcel.updateMany({
          where: { id: parcelId, status: "PENDING", riderId: null },
          data: { status: "ASSIGNED", riderId, assignedAt: now },
        });
        if (parcel.count === 0) throw fail("PARCEL_TAKEN");

        // 2. Then offers. Accepting needs this rider's offer to still be open
        //    and in time (by the database's clock, which also set it).
        if (options.offerId !== undefined) {
          const accepted = await tx.$executeRaw`
            update parcelo.parcel_offers
               set status = 'ACCEPTED', responded_at = now()
             where id = ${options.offerId} and parcel_id = ${parcelId}::uuid
               and rider_id = ${riderId} and status = 'PENDING' and expires_at > now()`;
          if (accepted === 0) throw fail("OFFER_EXPIRED");
        }
        // Any other open offer for this parcel or this rider is now moot.
        await tx.parcelOffer.updateMany({
          where: { status: "PENDING", OR: [{ parcelId }, { riderId }] },
          data: { status: "WITHDRAWN", respondedAt: now },
        });

        // 3. Then the rider: only one assignment can match AVAILABLE.
        const rider = await tx.rider.updateMany({
          where: { id: riderId, state: "AVAILABLE" },
          data: { state: "BUSY", currentParcelId: parcelId, lastAssignedAt: now },
        });
        if (rider.count === 0) throw fail("RIDER_BUSY");

        return { ok: true } as const;
      }, db),
    );
  } catch (error) {
    // Postgres' own backstops: one active job per rider, and riders that
    // never went online have no row to point at.
    if (isUniqueViolation(error, "parcels_one_active_job_per_rider")) {
      return { ok: false, reason: "RIDER_BUSY" };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return { ok: false, reason: "RIDER_BUSY" };
    }
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Offers                                                               */
/* ------------------------------------------------------------------ */

export type NewOffer = {
  parcelId: string;
  riderId: string;
  /** How long the rider has to accept. Default OFFER_SECONDS. */
  seconds?: number;
  distanceKm: number;
  radiusKm: number;
  score: number;
};

export type OfferResult =
  | { ok: true; offerId: bigint; expiresAt: Date }
  | { ok: false; reason: "PARCEL_GONE" | "PARCEL_HAS_OFFER" | "RIDER_UNAVAILABLE" };

/**
 * Offers a PENDING parcel to one free rider for OFFER_SECONDS.
 *
 * Prevents: one parcel being offered to two riders, or one rider being
 * offered two parcels, when two dispatchers run at once (the unique indexes
 * on open offers refuse the second), and offering a parcel that was just
 * cancelled or a rider who just became busy (both rows are locked, parcel
 * first, until the offer commits).
 */
export async function createOffer(offer: NewOffer, db: Db = prisma): Promise<OfferResult> {
  const fail = (reason: Extract<OfferResult, { ok: false }>["reason"]) =>
    new Abort<OfferResult>({ ok: false, reason });
  return abortable(() =>
    withTransaction(async (tx) => {
      // 1. Parcel: still waiting? Locked until we commit.
      const parcel = await tx.$queryRaw<unknown[]>`
        select 1 from parcelo.parcels
         where id = ${offer.parcelId}::uuid and status = 'PENDING'
         for update`;
      if (parcel.length === 0) throw fail("PARCEL_GONE");

      // 2. Offer: the unique indexes refuse a second open one.
      const inserted = await tx.$queryRaw<{ id: bigint; expires_at: Date }[]>`
        insert into parcelo.parcel_offers
               (parcel_id, rider_id, distance_km, radius_km, score, expires_at)
        values (${offer.parcelId}::uuid, ${offer.riderId}, ${offer.distanceKm},
                ${offer.radiusKm}, ${offer.score}, now() + ${offer.seconds ?? OFFER_SECONDS} * interval '1 second')
        on conflict do nothing
        returning id, expires_at`;
      const row = inserted[0];
      if (!row) {
        const open = await tx.parcelOffer.count({
          where: { parcelId: offer.parcelId, status: "PENDING" },
        });
        throw fail(open > 0 ? "PARCEL_HAS_OFFER" : "RIDER_UNAVAILABLE");
      }

      // 3. Rider: still free? FOR SHARE keeps them free until we commit.
      const rider = await tx.$queryRaw<unknown[]>`
        select 1 from parcelo.riders
         where id = ${offer.riderId} and state = 'AVAILABLE'
         for share`;
      if (rider.length === 0) throw fail("RIDER_UNAVAILABLE");

      return { ok: true, offerId: row.id, expiresAt: row.expires_at } as const;
    }, db),
  );
}

/**
 * Closes offers whose time ran out. One statement on one table, so it can't
 * deadlock with the transactions above; an accept racing it is decided by
 * `expires_at > now()` in assignRider.
 */
export async function expireOffers(db: Db = prisma) {
  return db.$queryRaw<{ id: bigint; parcel_id: string; rider_id: string }[]>`
    update parcelo.parcel_offers
       set status = 'EXPIRED', responded_at = now()
     where status = 'PENDING' and expires_at <= now()
     returning id, parcel_id, rider_id`;
}

/**
 * A rider turns an offer down. Prevents declining an offer that already
 * closed (accepted, expired or withdrawn): it must still be PENDING.
 */
export async function declineOffer(riderId: string, offerId: bigint, db: Db = prisma) {
  const rows = await db.$queryRaw<{ parcel_id: string }[]>`
    update parcelo.parcel_offers
       set status = 'DECLINED', responded_at = now()
     where id = ${offerId} and rider_id = ${riderId} and status = 'PENDING'
     returning parcel_id`;
  return rows[0] ? { ok: true as const, parcelId: rows[0].parcel_id } : { ok: false as const };
}

/* ------------------------------------------------------------------ */
/* Status                                                               */
/* ------------------------------------------------------------------ */

/** The states each move may start FROM. ASSIGNED goes through assignRider. */
const FROM: Record<Exclude<ParcelStatus, "PENDING" | "ASSIGNED">, ParcelStatus[]> = {
  PICKED_UP: ["ASSIGNED"],
  IN_TRANSIT: ["PICKED_UP"],
  DELIVERED: ["IN_TRANSIT"],
  CANCELLED: ["PENDING", "ASSIGNED"],
};
export type StatusTarget = keyof typeof FROM;

const STAMP = {
  PICKED_UP: "pickedUpAt",
  IN_TRANSIT: "inTransitAt",
  DELIVERED: "deliveredAt",
  CANCELLED: "cancelledAt",
} as const satisfies Record<StatusTarget, keyof Prisma.ParcelUpdateManyMutationInput>;

export type StatusFailure =
  | "NOT_FOUND"
  | "INVALID_TRANSITION"
  | "CONFLICT"
  | "WRONG_OTP"
  | "OTP_LOCKED"
  | "COD_NOT_COLLECTED";

export type StatusResult =
  | { ok: true; from: ParcelStatus; to: StatusTarget; riderId: string | null; customerId: string }
  | { ok: false; reason: StatusFailure; current?: ParcelStatus };

const RANK: Record<ParcelStatus, number> = {
  PENDING: 0,
  ASSIGNED: 1,
  PICKED_UP: 2,
  IN_TRANSIT: 3,
  DELIVERED: 4,
  CANCELLED: 4,
};

/**
 * Why a move didn't match its from-state. CONFLICT: someone else already
 * moved the parcel past it (or finished or cancelled it). INVALID_TRANSITION:
 * the move skips a step, so it was never allowed from here.
 */
function whyNot(current: ParcelStatus, to: StatusTarget): StatusFailure {
  if (RANK[current] === 4) return "CONFLICT";
  if (to === "CANCELLED") return "CONFLICT"; // already picked up
  return RANK[current] >= RANK[to] ? "CONFLICT" : "INVALID_TRANSITION";
}

const OTP_TRIES = 5;
const OTP_WINDOW_SECONDS = 15 * 60;

/**
 * Moves a parcel along its path: picked up, in transit, delivered (by its
 * rider), or cancelled (by its customer or staff).
 *
 * Prevents: a cancel and a pick-up pressed in the same moment both
 * succeeding. Each UPDATE names the from-state; whichever reaches Postgres
 * first wins, and the other matches 0 rows and is told what happened
 * ("already picked up, can't cancel"). On DELIVERED or CANCELLED the rider is
 * freed in the same transaction (parcel first, then rider), so a parcel can
 * never be finished while its rider stays BUSY, or the other way round.
 */
export async function updateParcelStatus(
  parcelId: string,
  to: StatusTarget,
  actor: Actor,
  options: { otp?: string; codCollected?: boolean; reason?: string; override?: boolean } = {},
  db: Db = prisma,
): Promise<StatusResult> {
  const from = FROM[to];
  // Staff may confirm a delivery without the code (e.g. the rider's phone
  // died). The path and the from-state still apply.
  const override = options.override === true && actor.role === "admin";
  const otpKey = `otp-tries:${parcelId}`;
  if (to === "DELIVERED" && !override && Number(await redis.get(otpKey)) >= OTP_TRIES) {
    return { ok: false, reason: "OTP_LOCKED" };
  }

  // Who may make this move: the rider on the job, the customer who booked
  // it, or staff. It's part of the WHERE, like the from-state.
  const who: Prisma.ParcelWhereInput =
    actor.role === "rider"
      ? { riderId: actor.id ?? "-" }
      : actor.role === "customer"
        ? { customerId: actor.id ?? "-" }
        : {};
  if (actor.role === "rider" && to === "CANCELLED")
    return { ok: false, reason: "INVALID_TRANSITION" };
  if (actor.role === "customer" && to !== "CANCELLED")
    return { ok: false, reason: "INVALID_TRANSITION" };

  const now = new Date();
  const proof: Prisma.ParcelWhereInput =
    to === "DELIVERED" && !override
      ? { deliveryOtp: options.otp ?? "-", ...(options.codCollected ? {} : { codPence: 0 }) }
      : {};

  const result = await withTransaction(async (tx): Promise<StatusResult> => {
    // 1. Parcel first.
    const updated = await tx.parcel.updateMany({
      where: { id: parcelId, status: { in: from }, ...who, ...proof },
      data: {
        status: to,
        [STAMP[to]]: now,
        ...(to === "CANCELLED" && {
          cancelledBy: actor.role === "customer" ? "customer" : "admin",
          cancelReason: options.reason ?? null,
        }),
      },
    });

    if (updated.count === 0) {
      // Nothing changed. Say why, from the row as it is now.
      const current = await tx.parcel.findFirst({
        where: { id: parcelId, ...who },
        select: { status: true, deliveryOtp: true, codPence: true },
      });
      if (!current) return { ok: false, reason: "NOT_FOUND" };
      if (!from.includes(current.status)) {
        return { ok: false, reason: whyNot(current.status, to), current: current.status };
      }
      if (current.deliveryOtp !== options.otp) return { ok: false, reason: "WRONG_OTP" };
      return { ok: false, reason: "COD_NOT_COLLECTED" };
    }

    // Locked by our UPDATE: read what we need to finish.
    const parcel = await tx.parcel.findUniqueOrThrow({
      where: { id: parcelId },
      select: { riderId: true, customerId: true, codPence: true },
    });
    if (to === "DELIVERED" && parcel.codPence > 0) {
      await tx.parcel.update({ where: { id: parcelId }, data: { codCollectedAt: now } });
    }

    // 2. Then offers: a cancelled parcel's open offer closes.
    if (to === "CANCELLED") {
      await tx.parcelOffer.updateMany({
        where: { parcelId, status: "PENDING" },
        data: { status: "WITHDRAWN", respondedAt: now },
      });
    }

    // 3. Then the rider, freed when the job ends.
    if ((to === "DELIVERED" || to === "CANCELLED") && parcel.riderId) {
      await tx.rider.updateMany({
        where: { id: parcel.riderId, currentParcelId: parcelId },
        data: { state: "AVAILABLE", currentParcelId: null, idleSince: now },
      });
    }

    // A cancelled parcel had a rider only if it was ASSIGNED.
    const fromState: ParcelStatus =
      to === "CANCELLED" ? (parcel.riderId ? "ASSIGNED" : "PENDING") : from[0]!;
    return {
      ok: true,
      from: fromState,
      to,
      riderId: parcel.riderId,
      customerId: parcel.customerId,
    };
  }, db);

  if (!result.ok && result.reason === "WRONG_OTP")
    await incrementWithTtl(otpKey, OTP_WINDOW_SECONDS);
  return result;
}

/* ------------------------------------------------------------------ */
/* Online / offline                                                     */
/* ------------------------------------------------------------------ */

export async function riderState(riderId: string, db: Db = prisma): Promise<RiderState> {
  const rider = await db.rider.findUnique({ where: { id: riderId }, select: { state: true } });
  return rider?.state ?? "OFFLINE";
}

/**
 * Goes online until `until` (the rider picks how long). Prevents a BUSY rider
 * being set back to AVAILABLE by a stray "online" tap: only an OFFLINE row
 * (or none yet) becomes AVAILABLE; an online rider just gets the new end time.
 */
export async function goOnline(riderId: string, until: Date, db: Db = prisma): Promise<RiderState> {
  const rows = await db.$queryRaw<{ state: RiderState }[]>`
    insert into parcelo.riders (id, state, idle_since, online_until, updated_at)
    values (${riderId}, 'AVAILABLE', now(), ${until}, now())
    on conflict (id) do update set
      state = case when parcelo.riders.state = 'OFFLINE' then 'AVAILABLE'::parcelo."RiderState"
                   else parcelo.riders.state end,
      idle_since = case when parcelo.riders.state = 'OFFLINE' then now()
                        else parcelo.riders.idle_since end,
      online_until = ${until}
    returning state::text as state`;
  return rows[0]?.state ?? riderState(riderId, db);
}

/**
 * Riders whose chosen time is up go offline. Prevents taking a rider off a
 * job: only AVAILABLE riders match; a BUSY one goes offline after delivering.
 * Their open offers close first (offers before riders, as everywhere).
 */
export async function expireOnlineRiders(db: Db = prisma): Promise<string[]> {
  return withTransaction(async (tx) => {
    await tx.$executeRaw`
      update parcelo.parcel_offers o set status = 'WITHDRAWN', responded_at = now()
        from parcelo.riders r
       where o.rider_id = r.id and o.status = 'PENDING'
         and r.state = 'AVAILABLE' and r.online_until <= now()`;
    const rows = await tx.$queryRaw<{ id: string }[]>`
      update parcelo.riders set state = 'OFFLINE', online_until = null
       where state = 'AVAILABLE' and online_until <= now()
       returning id`;
    return rows.map((row) => row.id);
  }, db);
}

/**
 * Goes offline. Prevents a rider vanishing mid-job: only an AVAILABLE rider
 * can. Their open offer, if any, is withdrawn first (offers before riders).
 */
export async function goOffline(riderId: string, db: Db = prisma) {
  return withTransaction(async (tx) => {
    const withdrawn = await tx.$queryRaw<{ parcel_id: string }[]>`
      update parcelo.parcel_offers set status = 'WITHDRAWN', responded_at = now()
       where rider_id = ${riderId} and status = 'PENDING'
       returning parcel_id`;
    const updated = await tx.rider.updateMany({
      where: { id: riderId, state: "AVAILABLE" },
      data: { state: "OFFLINE", onlineUntil: null },
    });
    const now = updated.count === 0 && (await tx.rider.findUnique({ where: { id: riderId } }));
    const busy = now ? now.state === "BUSY" : false;
    return { ok: !busy, withdrawnParcelId: withdrawn[0]?.parcel_id ?? null };
  }, db);
}

/* ------------------------------------------------------------------ */
/* Parcel starvation alert, cash settlement                             */
/* ------------------------------------------------------------------ */

/**
 * Marks a long-waiting parcel as alerted. Prevents two dispatchers sending
 * the same alert twice: only the first UPDATE matches `IS NULL`.
 */
export async function markNoRiderAlert(parcelId: string, db: Db = prisma): Promise<boolean> {
  const marked = await db.parcel.updateMany({
    where: { id: parcelId, status: "PENDING", noRiderAlertAt: null },
    data: { noRiderAlertAt: new Date() },
  });
  return marked.count > 0;
}

/**
 * Staff record that a rider handed in their collected cash. Prevents settling
 * the same parcel twice: only rows still unsettled match.
 */
export async function settleCod(riderId: string, db: Db = prisma) {
  const rows = await db.$queryRaw<{ count: bigint; pence: bigint | null }[]>`
    with settled as (
      update parcelo.parcels set cod_settled_at = now()
       where rider_id = ${riderId} and status = 'DELIVERED'
         and cod_pence > 0 and cod_collected_at is not null and cod_settled_at is null
       returning cod_pence)
    select count(*) as count, sum(cod_pence) as pence from settled`;
  return { parcels: Number(rows[0]?.count ?? 0), pence: Number(rows[0]?.pence ?? 0) };
}
