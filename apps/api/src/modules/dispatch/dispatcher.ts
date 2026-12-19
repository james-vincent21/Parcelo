import { randomUUID } from "node:crypto";
import {
  LIVE_FRESH_SECONDS,
  MILE_KM,
  OFFER_SECONDS,
  OFFER_SECONDS_FIXED,
  PARCEL_TYPE_LABEL,
  SOCKET_EVENTS,
  type ParcelType,
} from "@parcelo/shared";
import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { sendMailInBackground } from "../../lib/mailer";
import { prisma, type Db } from "../../lib/prisma";
import { redis } from "../../lib/redis";
import { emitToAdmins, emitToUser } from "../realtime";
import { recordParcelEvent } from "../tracking";
import { findUser, findUsers } from "../users";
import { adminNoRiderEmail, jobOfferEmail, riderOfflineEmail, stillSearchingEmail } from "./emails";
import { getDispatchArea } from "./area";
import { clearLocation, nearbyRiders } from "./locations";
import {
  NO_RIDER_ALERT_MINUTES,
  REOFFER_AFTER_MINUTES,
  rankCandidates,
  searchRadiusKm,
} from "./scoring";
import { createOffer, expireOffers, expireOnlineRiders, markNoRiderAlert } from "./transitions";

/**
 * The dispatcher: every few seconds (and straight after a booking, decline or
 * cancel) it closes offers that ran out and offers each waiting parcel to the
 * best free rider nearby.
 *
 *   1. MongoDB: "who is near the pickup?"   (a suggestion, may be stale)
 *   2. Postgres: "of those, who is free?"   (the truth)
 *   3. Rank by distance minus waiting time  (no rider starves)
 *   4. Postgres: offer to the best one, atomically; if that fails, the next
 *
 * The rider then has OFFER_SECONDS to accept, which assigns the parcel in one
 * transaction (assignRider). The search radius grows with the parcel's age,
 * and a parcel waiting too long alerts Parcelo (no parcel starves).
 */
const TICK_MS = 3_000;
const LOCK_KEY = "dispatch:lock";
const LOCK_MS = 20_000;

type PendingParcel = {
  id: string;
  tracking_code: string;
  customer_id: string;
  pickup_lat: number;
  pickup_lng: number;
  pickup_postcode: string;
  drop_postcode: string;
  parcel_type: ParcelType;
  created_at: Date;
  no_rider_alert_at: Date | null;
};

/** One pass. Exported for tests; the loop below calls it under a lock. */
export async function dispatchOnce(db: Db = prisma): Promise<{ offered: number; expired: number }> {
  // Riders whose chosen online time is up: offline, and told by email.
  for (const riderId of await expireOnlineRiders(db)) {
    await clearLocation(riderId).catch(() => undefined);
    emitToUser(riderId, SOCKET_EVENTS.RIDER_SYNC);
    emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
    const rider = await findUser(riderId);
    if (rider) sendMailInBackground(riderOfflineEmail({ to: rider.email, name: rider.name }));
  }

  // Offers whose time ran out: the parcel goes back in the queue.
  const expired = await expireOffers(db);
  const expiredNames = expired.length
    ? await findUsers(expired.map((offer) => offer.rider_id)).catch(() => new Map())
    : new Map();
  for (const offer of expired) {
    void recordParcelEvent({
      parcelId: offer.parcel_id,
      kind: "OFFER",
      from: "OFFERED",
      to: "EXPIRED",
      changedBy: { type: "SYSTEM", id: null },
      note: `${expiredNames.get(offer.rider_id)?.name ?? "The rider"} didn't answer in time`,
    });
    emitToUser(offer.rider_id, SOCKET_EVENTS.RIDER_SYNC);
  }

  // Waiting parcels with no open offer, oldest first (first come, first served).
  // Sandbox parcels (TEST API credentials) never reach a rider.
  const pending = await db.$queryRaw<PendingParcel[]>`
    select id, tracking_code, customer_id, pickup_lat, pickup_lng, pickup_postcode, drop_postcode,
           parcel_type::text as parcel_type, created_at, no_rider_alert_at
      from parcelo.parcels p
     where status = 'PENDING'
       and not is_test
       and not exists (select 1 from parcelo.parcel_offers o
                        where o.parcel_id = p.id and o.status = 'PENDING')
     order by created_at
     limit 50`;

  let offered = 0;
  for (const parcel of pending) {
    try {
      if (await offerToBestRider(parcel, db)) offered++;
    } catch (error) {
      logger.error({ err: error, parcelId: parcel.id }, "Dispatch failed for a parcel");
    }
  }
  return { offered, expired: expired.length };
}

async function offerToBestRider(parcel: PendingParcel, db: Db): Promise<boolean> {
  const waitingMinutes = (Date.now() - parcel.created_at.getTime()) / 60_000;
  const area = await getDispatchArea(db);
  const radiusKm = searchRadiusKm(waitingMinutes, area.maxRadiusKm);

  if (waitingMinutes >= NO_RIDER_ALERT_MINUTES && !parcel.no_rider_alert_at) {
    await alertNoRider(parcel, Math.round(waitingMinutes), db);
  }

  // 1. Mongo suggests who is near.
  const near = await nearbyRiders({ lat: parcel.pickup_lat, lng: parcel.pickup_lng }, radiusKm);
  if (near.length === 0) return false;

  // 2. Postgres says who of them is free, and how long each has waited.
  //    Riders who declined this parcel aren't asked again; riders who let an
  //    offer for it run out can be, after a short while.
  const free = await db.$queryRaw<{ id: string; idle_minutes: number }[]>`
    select r.id, extract(epoch from (now() - r.idle_since)) / 60 as idle_minutes
      from parcelo.riders r
     where r.id = any(${near.map((rider) => rider.riderId)}::text[])
       and r.state = 'AVAILABLE'
       and not exists (select 1 from parcelo.parcel_offers o
                        where o.rider_id = r.id and o.status = 'PENDING')
       and not exists (select 1 from parcelo.parcel_offers o
                        where o.parcel_id = ${parcel.id}::uuid and o.rider_id = r.id
                          and (o.status = 'DECLINED'
                               or o.created_at > now() - ${REOFFER_AFTER_MINUTES} * interval '1 minute'))`;
  const distance = new Map(near.map((rider) => [rider.riderId, rider.distanceKm]));
  // Riders who may not be looking at the page: waiting at a postcode, or
  // live GPS that went quiet (phone locked). They get an email and longer.
  const away = new Set(
    near
      .filter((rider) => rider.mode === "fixed" || rider.lastSeenSeconds > LIVE_FRESH_SECONDS)
      .map((rider) => rider.riderId),
  );

  // 3. Best first: near, and waiting longest.
  const ranked = rankCandidates(
    free.map((rider) => ({
      riderId: rider.id,
      distanceKm: distance.get(rider.id) ?? radiusKm,
      idleMinutes: Number(rider.idle_minutes),
    })),
  );

  // 4. Offer, atomically. If the rider was taken meanwhile, try the next.
  for (const candidate of ranked) {
    const fixed = away.has(candidate.riderId);
    const result = await createOffer(
      {
        parcelId: parcel.id,
        riderId: candidate.riderId,
        seconds: fixed ? OFFER_SECONDS_FIXED : OFFER_SECONDS,
        distanceKm: candidate.distanceKm,
        radiusKm,
        score: candidate.score,
      },
      db,
    );
    if (result.ok) {
      void recordParcelEvent({
        parcelId: parcel.id,
        kind: "OFFER",
        from: null,
        to: "OFFERED",
        changedBy: { type: "SYSTEM", id: null },
        note: await offerNote(candidate.riderId, ranked, near, radiusKm).catch(
          () => `${miles(candidate.distanceKm)} away`,
        ),
      });
      emitToUser(candidate.riderId, SOCKET_EVENTS.RIDER_SYNC);
      if (fixed) void emailOffer(candidate.riderId, parcel, candidate.distanceKm);
      return true;
    }
    if (result.reason !== "RIDER_UNAVAILABLE") return false; // parcel gone or already offered
  }
  return false;
}

const miles = (km: number) => `${(km / MILE_KM).toFixed(1)} mi`;

/**
 * Why this rider got the offer, for the parcel's history in the admin panel:
 * every free rider in range, best first (distance and how long they have
 * been waiting), and who was near but not free.
 */
async function offerNote(
  chosenId: string,
  ranked: { riderId: string; distanceKm: number; idleMinutes: number }[],
  near: { riderId: string; distanceKm: number }[],
  radiusKm: number,
): Promise<string> {
  const names = await findUsers(near.map((rider) => rider.riderId));
  const name = (id: string) => names.get(id)?.name ?? "Unknown rider";
  const chosen = ranked.find((rider) => rider.riderId === chosenId)!;
  const order = ranked
    .slice(0, 6)
    .map(
      (rider, i) =>
        `${i + 1}. ${name(rider.riderId)} ${miles(rider.distanceKm)}, free ${Math.round(rider.idleMinutes)} min`,
    )
    .join(" · ");
  const freeIds = new Set(ranked.map((rider) => rider.riderId));
  const notFree = near.filter((rider) => !freeIds.has(rider.riderId));
  return [
    `Offered to ${name(chosenId)}, ${miles(chosen.distanceKm)} from pickup (searching within ${miles(radiusKm)}).`,
    `Free riders, best first: ${order}.`,
    notFree.length
      ? `Near but busy or already asked: ${notFree.map((r) => `${name(r.riderId)} ${miles(r.distanceKm)}`).join(", ")}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

async function emailOffer(riderId: string, parcel: PendingParcel, distanceKm: number) {
  const rider = await findUser(riderId);
  if (!rider) return;
  sendMailInBackground(
    jobOfferEmail({
      to: rider.email,
      name: rider.name,
      pickupPostcode: parcel.pickup_postcode,
      dropPostcode: parcel.drop_postcode,
      parcelType: PARCEL_TYPE_LABEL[parcel.parcel_type],
      distanceKm,
      minutes: Math.round(OFFER_SECONDS_FIXED / 60),
    }),
  );
}

/** Once per parcel: tell the customer and Parcelo staff it's taking long. */
async function alertNoRider(parcel: PendingParcel, minutes: number, db: Db): Promise<void> {
  if (!(await markNoRiderAlert(parcel.id, db))) return;
  logger.warn({ trackingCode: parcel.tracking_code, minutes }, "No rider found yet");
  void recordParcelEvent({
    parcelId: parcel.id,
    kind: "ALERT",
    from: "PENDING",
    to: "NO_RIDER_ALERT",
    changedBy: { type: "SYSTEM", id: null },
    note: `waited ${minutes} min`,
  });
  emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);

  const customer = await findUser(parcel.customer_id);
  if (customer) {
    sendMailInBackground(
      stillSearchingEmail({ to: customer.email, trackingCode: parcel.tracking_code }),
    );
  }
  for (const admin of env.ADMIN_EMAILS) {
    sendMailInBackground(
      adminNoRiderEmail({
        to: admin,
        trackingCode: parcel.tracking_code,
        postcode: parcel.pickup_postcode,
        minutes,
      }),
    );
  }
}

/* ------------------------------------------------------------------ */
/* The loop                                                             */
/* ------------------------------------------------------------------ */

let timer: NodeJS.Timeout | null = null;
let running = false;
let again = false;

/** Releases the lock only if it's still ours (it may have expired). */
const RELEASE = `if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) end return 0`;

async function tick(): Promise<void> {
  if (running) {
    again = true;
    return;
  }
  running = true;
  const token = randomUUID();
  try {
    // One dispatcher at a time across all API servers. Postgres would stay
    // correct without it; the lock just saves duplicate work.
    const locked = await redis.set(LOCK_KEY, token, "PX", LOCK_MS, "NX");
    if (locked) await dispatchOnce();
  } catch (error) {
    logger.error({ err: error }, "Dispatch tick failed");
  } finally {
    await redis.eval(RELEASE, 1, LOCK_KEY, token).catch(() => undefined);
    running = false;
    if (again) {
      again = false;
      setImmediate(() => void tick());
    }
  }
}

/** Runs a pass now: after a booking, a decline, a cancel or a rider going online. */
export function kickDispatch(): void {
  if (timer) setImmediate(() => void tick());
}

export function startDispatcher(): void {
  if (timer) return;
  timer = setInterval(() => void tick(), TICK_MS);
  timer.unref();
  logger.info({ everyMs: TICK_MS }, "Dispatcher started");
}

export function stopDispatcher(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
