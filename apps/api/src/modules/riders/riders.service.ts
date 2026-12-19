import { z } from "zod";
import {
  ONLINE_HOURS,
  PARCEL_ERROR,
  type RiderLive,
  type RiderOffer,
  type RiderStatus,
  type RiderSummary,
  type ParcelType,
} from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { prisma } from "../../lib/prisma";
import type { Session } from "../auth";
import {
  afterStatusChange,
  assignRider,
  clearLocation,
  declineOffer,
  goOffline,
  goOnline,
  kickDispatch,
  riderLocations,
  riderState,
  saveLocation,
  setFixedLocation,
  updateParcelStatus,
  type StatusTarget,
} from "../dispatch";
import {
  assignError,
  geocodePostcodes,
  postcodeArea,
  serviceArea,
  statusError,
  viewParcel,
} from "../parcels";
import { nudgeAdmins } from "../realtime";
import { recordParcelEvent } from "../tracking";
import { findUser } from "../users";

const rider = (id: string) => ({ role: "rider" as const, id });

/**
 * The signed-in rider's summary. Approval and phone are read from MongoDB,
 * not the session: the session is cached, and staff may have just approved.
 */
export async function getRiderSummary(session: Session): Promise<RiderSummary> {
  const { user } = session;
  const fresh = await findUser(user.id);
  return {
    id: user.id,
    name: fresh?.name ?? user.name,
    email: user.email,
    image: fresh?.image ?? user.image ?? null,
    phone: fresh?.phone ?? null,
    emailVerified: user.emailVerified,
    status: (fresh?.riderStatus ?? "pending") as RiderStatus,
    memberSince: new Date(user.createdAt).toISOString(),
  };
}

/** Everything the rider dashboard shows right now. */
export async function getLive(riderId: string): Promise<RiderLive> {
  const [row, locations] = await Promise.all([
    prisma.rider.findUnique({ where: { id: riderId }, select: { state: true, onlineUntil: true } }),
    riderLocations([riderId]),
  ]);
  const state = row?.state ?? "OFFLINE";
  const location = state === "OFFLINE" ? undefined : locations.get(riderId);

  const job = await prisma.parcel.findFirst({
    where: { riderId, status: { in: ["ASSIGNED", "PICKED_UP", "IN_TRANSIT"] } },
  });

  let offer: RiderOffer | null = null;
  if (state === "AVAILABLE") {
    const open = await prisma.parcelOffer.findFirst({
      where: { riderId, status: "PENDING", expiresAt: { gt: new Date() } },
      include: { parcel: true },
    });
    if (open) {
      offer = {
        id: open.id.toString(),
        expiresAt: open.expiresAt.toISOString(),
        distanceToPickupKm: Math.round(open.distanceKm * 10) / 10,
        riderAt: location ? { lat: location.lat, lng: location.lng } : null,
        pickupAt: { lat: open.parcel.pickupLat, lng: open.parcel.pickupLng },
        radiusKm: open.radiusKm,
        parcel: {
          trackingCode: open.parcel.trackingCode,
          parcelType: open.parcel.parcelType as ParcelType,
          weightGrams: open.parcel.weightGrams,
          pickupArea: postcodeArea(open.parcel.pickupPostcode),
          dropArea: postcodeArea(open.parcel.dropPostcode),
          distanceKm: Math.round(open.parcel.distanceKm * 10) / 10,
          codPence: open.parcel.codPence,
        },
      };
    }
  }

  return {
    state,
    onlineUntil: state === "OFFLINE" ? null : (row?.onlineUntil?.toISOString() ?? null),
    location: location
      ? {
          mode: location.mode,
          label: location.label,
          updatedAt: location.updatedAt.toISOString(),
          lat: location.lat,
          lng: location.lng,
        }
      : null,
    offer,
    job: job ? await viewParcel(job, { id: riderId, role: "rider" }) : null,
  };
}

export const goOnlineSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("fixed"),
    postcode: z.string().trim().min(2, "Enter the postcode or area where you'll wait.").max(80),
    hours: z.number().min(ONLINE_HOURS.min).max(ONLINE_HOURS.max),
  }),
  z.object({
    mode: z.literal("live"),
    hours: z.number().min(ONLINE_HOURS.min).max(ONLINE_HOURS.max),
  }),
]);

/**
 * Goes online for a chosen number of hours, at a fixed postcode (works with
 * the page closed) or with live GPS (while the page is open). Only approved
 * riders with a phone number customers can call. Calling it again while
 * online moves the spot or changes the end time.
 */
export async function goOnlineFor(
  riderId: string,
  input: z.infer<typeof goOnlineSchema>,
): Promise<RiderLive> {
  const user = await findUser(riderId);
  if (user?.riderStatus !== "approved") {
    throw new HttpError(
      403,
      PARCEL_ERROR.RIDER_NOT_APPROVED,
      user?.riderStatus === "suspended"
        ? "Your rider account is suspended. Contact Parcelo."
        : "Parcelo hasn't approved your rider account yet.",
    );
  }
  if (!user.phone) {
    throw new HttpError(
      400,
      PARCEL_ERROR.PHONE_REQUIRED,
      "Add your phone number first, so customers can call you.",
    );
  }

  const until = new Date(Date.now() + input.hours * 3600_000);
  // Check the postcode before going online, so a typo doesn't leave the
  // rider online with no location.
  const place =
    input.mode === "fixed"
      ? (await geocodePostcodes([input.postcode], () => areaAround(riderId)))[0]!
      : null;
  await goOnline(riderId, until);
  if (place) await setFixedLocation(riderId, place, until);
  // Switching to live GPS: drop the old postcode spot, so the page starts
  // sending GPS and riders aren't matched at a place they've left.
  else if ((await riderLocations([riderId])).get(riderId)?.mode === "fixed")
    await clearLocation(riderId);
  kickDispatch();
  nudgeAdmins(); // staff see the rider come online
  return getLive(riderId);
}

/**
 * Where a rider's typed place most likely is: near where they last were,
 * else where we work. "1230" from a rider in Dhaka means Uttara.
 */
async function areaAround(riderId: string) {
  const own = (await riderLocations([riderId])).get(riderId);
  return own ? [own] : serviceArea();
}

export const spotSchema = z.object({
  postcode: z.string().trim().min(2, "Enter the postcode or area where you are.").max(80),
});

/**
 * Moves an online rider to another postcode (they rode somewhere else, or
 * would rather wait at a postcode than send GPS). The end of their online
 * time stays the same. Works on a job too, so the map stays right.
 */
export async function moveSpot(
  riderId: string,
  input: z.infer<typeof spotSchema>,
): Promise<RiderLive> {
  const row = await prisma.rider.findUnique({
    where: { id: riderId },
    select: { state: true, onlineUntil: true },
  });
  if (!row || row.state === "OFFLINE" || !row.onlineUntil) {
    throw new HttpError(409, "NOT_ONLINE", "Go online first, then you can change where you are.");
  }
  const place = (await geocodePostcodes([input.postcode], () => areaAround(riderId)))[0]!;
  await setFixedLocation(riderId, place, row.onlineUntil);
  kickDispatch(); // new spot: jobs near it may now reach this rider
  nudgeAdmins();
  return getLive(riderId);
}

export async function goOfflineFor(riderId: string): Promise<RiderLive> {
  const result = await goOffline(riderId);
  if (!result.ok) {
    throw new HttpError(
      409,
      PARCEL_ERROR.FINISH_JOB_FIRST,
      "Finish your current job before going offline.",
    );
  }
  await clearLocation(riderId);
  if (result.withdrawnParcelId) kickDispatch();
  nudgeAdmins();
  return getLive(riderId);
}

export const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().min(0).max(100_000).nullable().optional(),
  /** When the device took the reading, in ms since 1970 (the device's clock). */
  recordedAt: z.number().int().positive(),
});

/**
 * The device's time for a reading, unless its clock is clearly wrong (some
 * phones report GPS fixes years off). A bad time would make every later
 * reading look "older" and be ignored, so the server's time is used then.
 */
const CLOCK_SLACK_MS = 5 * 60_000;
export function readingTime(deviceMs: number, now = Date.now()): Date {
  return new Date(Math.abs(deviceMs - now) > CLOCK_SLACK_MS ? now : deviceMs);
}

/** Saves the rider's location, unless an older reading arrived late. */
export async function updateLocation(riderId: string, input: z.infer<typeof locationSchema>) {
  const state = await riderState(riderId);
  // Offline riders aren't tracked; the answer tells the app to stop sending.
  if (state === "OFFLINE") return { state, saved: false };
  const result = await saveLocation(riderId, {
    lat: input.lat,
    lng: input.lng,
    accuracyM: input.accuracyM ?? null,
    recordedAt: readingTime(input.recordedAt),
  });
  // The admin map follows riders, every 10 s at most.
  if (result === "saved") nudgeAdmins("locations", 10_000);
  return { state, saved: result === "saved" };
}

function offerId(raw: string): bigint {
  if (!/^\d{1,18}$/.test(raw)) throw HttpError.notFound("Offer not found.");
  return BigInt(raw);
}

/** Accepts an offer: the parcel is assigned in one transaction (assignRider). */
export async function acceptOffer(riderId: string, rawOfferId: string): Promise<RiderLive> {
  const id = offerId(rawOfferId);
  const offer = await prisma.parcelOffer.findFirst({
    where: { id, riderId },
    select: { parcelId: true },
  });
  if (!offer) throw HttpError.notFound("Offer not found.");

  const result = await assignRider(offer.parcelId, riderId, { offerId: id });
  if (!result.ok) {
    kickDispatch();
    throw assignError(result);
  }
  await afterStatusChange({
    parcelId: offer.parcelId,
    from: "PENDING",
    to: "ASSIGNED",
    actor: rider(riderId),
  });
  return getLive(riderId);
}

export async function rejectOffer(riderId: string, rawOfferId: string): Promise<RiderLive> {
  const result = await declineOffer(riderId, offerId(rawOfferId));
  if (!result.ok)
    throw new HttpError(409, PARCEL_ERROR.OFFER_EXPIRED, "This offer has already closed.");
  void recordParcelEvent({
    parcelId: result.parcelId,
    kind: "OFFER",
    from: "OFFERED",
    to: "DECLINED",
    changedBy: { type: "RIDER", id: riderId },
  });
  kickDispatch();
  nudgeAdmins();
  return getLive(riderId);
}

export const jobStepSchema = z.object({
  to: z.enum(["PICKED_UP", "IN_TRANSIT", "DELIVERED"]),
  otp: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "The delivery code is 4 digits.")
    .optional(),
  codCollected: z.boolean().optional(),
});

/** Picked up, on the way, delivered: one step at a time. */
export async function jobStep(
  riderId: string,
  parcelId: string,
  input: z.infer<typeof jobStepSchema>,
) {
  if (!/^[0-9a-f-]{36}$/i.test(parcelId)) throw HttpError.notFound("Job not found.");
  const to: StatusTarget = input.to;
  const result = await updateParcelStatus(parcelId, to, rider(riderId), {
    otp: input.otp,
    codCollected: input.codCollected,
  });
  if (!result.ok) throw statusError(result);
  await afterStatusChange({ parcelId, from: result.from, to, actor: rider(riderId) });
  if (to === "DELIVERED") kickDispatch(); // free again: next job
  return getLive(riderId);
}
