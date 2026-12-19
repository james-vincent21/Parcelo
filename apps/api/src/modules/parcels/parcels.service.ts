import { randomInt } from "node:crypto";
import { z } from "zod";
import {
  ACTIVE_STATUSES,
  deliveryChargeFor,
  PARCEL_ERROR,
  PARCEL_LIMITS,
  PARCEL_TYPES,
  SOCKET_EVENTS,
  type Parcel,
  type ParcelQuote,
  type ParcelType,
  type ParcelStats,
  type ParcelStatus,
  type PublicTracking,
} from "@parcelo/shared";
import type { Prisma } from "../../../generated/pg/client";
import { HttpError } from "../../lib/http-error";
import { isUniqueViolation, prisma, type Db } from "../../lib/prisma";
import { afterStatusChange, kickDispatch, updateParcelStatus, type Actor } from "../dispatch";
import { getPricing } from "../pricing";
import { emitToAdmins } from "../realtime";
import { recordParcelEvent } from "../tracking";
import { findUser } from "../users";
import { statusError } from "./errors";
import { ROAD_FACTOR, geocodePostcodes, haversineKm, postcodeArea } from "./geocode";
import { serviceArea } from "./service-area";
import { viewParcel, viewParcels, type Viewer } from "./view";

/* ------------------------------------------------------------------ */
/* Booking                                                              */
/* ------------------------------------------------------------------ */

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9 ()-]{6,19}$/, "Enter a valid phone number.");

const stop = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(80),
  phone,
  address: z.string().trim().min(5, "Enter the full address.").max(200),
  postcode: z.string().trim().min(2, "Enter the postcode or area.").max(80),
});

export const createParcelSchema = z.object({
  pickup: stop,
  drop: stop,
  parcelType: z.enum(PARCEL_TYPES),
  weightGrams: z
    .number()
    .int()
    .min(1)
    .max(PARCEL_LIMITS.maxWeightGrams, "Parcels can weigh up to 25 kg."),
  note: z
    .string()
    .trim()
    .max(500)
    .nullish()
    .transform((value) => value || null),
  codPence: z
    .number()
    .int()
    .min(0)
    .max(PARCEL_LIMITS.maxCodPence, "Cash on delivery is up to £500.")
    .default(0),
});
export type CreateParcelInput = z.infer<typeof createParcelSchema>;

/** Random and never sequential, without look-alikes (0/O, 1/I): PCL-8F3K2Q. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newTrackingCode(): string {
  let code = "PCL-";
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

export function newDeliveryOtp(): string {
  return String(randomInt(10_000)).padStart(4, "0");
}

/** The postcodes are looked up first; tests pass places in directly. */
export type Places = {
  pickup: { lat: number; lng: number; postcode: string };
  drop: { lat: number; lng: number; postcode: string };
};

/**
 * Booked through the partner API: with which credentials, the partner's
 * order number, and whether it's a sandbox (test) parcel.
 */
export type BookingSource = { apiKeyId: string; externalRef: string | null; isTest: boolean };

/**
 * Books a parcel: PENDING, with a fresh tracking code and delivery code.
 * Two bookings can draw the same random code; the unique index refuses the
 * second, and it simply draws again.
 *
 * With a partner order number (`source.externalRef`) the booking happens at
 * most once per account: a retried request gets the parcel already booked
 * (see bookOnce).
 */
export async function createParcel(
  customerId: string,
  input: CreateParcelInput,
  places?: Places,
  db: Db = prisma,
  source?: BookingSource,
): Promise<Parcel> {
  let resolved: Places;
  if (places) {
    resolved = places;
  } else {
    const [pickup, drop] = await geocodePostcodes(
      [input.pickup.postcode, input.drop.postcode],
      serviceArea,
    );
    resolved = { pickup: pickup!, drop: drop! };
  }

  const distanceKm = haversineKm(resolved.pickup, resolved.drop) * ROAD_FACTOR;
  if (distanceKm > PARCEL_LIMITS.maxDistanceKm) {
    throw new HttpError(
      422,
      PARCEL_ERROR.TOO_FAR,
      "Same-day delivery is within one city: those places are too far apart.",
    );
  }

  const data: Omit<Prisma.ParcelUncheckedCreateInput, "trackingCode"> = {
    customerId,
    pickupName: input.pickup.name,
    pickupPhone: input.pickup.phone,
    pickupAddress: input.pickup.address,
    pickupPostcode: resolved.pickup.postcode,
    pickupLat: resolved.pickup.lat,
    pickupLng: resolved.pickup.lng,
    receiverName: input.drop.name,
    receiverPhone: input.drop.phone,
    dropAddress: input.drop.address,
    dropPostcode: resolved.drop.postcode,
    dropLat: resolved.drop.lat,
    dropLng: resolved.drop.lng,
    parcelType: input.parcelType,
    weightGrams: input.weightGrams,
    note: input.note,
    distanceKm,
    deliveryChargePence: deliveryChargeFor(await getPricing(db), input.parcelType, distanceKm),
    codPence: input.codPence,
    deliveryOtp: newDeliveryOtp(),
    apiKeyId: source?.apiKeyId ?? null,
    externalRef: source?.externalRef ?? null,
    isTest: source?.isTest ?? false,
  };

  for (let attempt = 1; ; attempt++) {
    try {
      const row = await db.parcel.create({ data: { ...data, trackingCode: newTrackingCode() } });
      await recordParcelEvent({
        parcelId: row.id,
        kind: "STATUS",
        from: null,
        to: "PENDING",
        changedBy: { type: "CUSTOMER", id: customerId },
      });
      kickDispatch();
      emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
      return viewParcel(row, { id: customerId, role: "customer" });
    } catch (error) {
      if (attempt < 5 && isUniqueViolation(error, "tracking_code")) continue;
      throw error;
    }
  }
}

/** The charge for a trip before booking: same distance and prices as createParcel. */
export async function quoteParcel(
  pickupPostcode: string,
  dropPostcode: string,
  parcelType: ParcelType,
): Promise<ParcelQuote> {
  const [pickup, drop] = await geocodePostcodes([pickupPostcode, dropPostcode], serviceArea);
  const distanceKm = haversineKm(pickup!, drop!) * ROAD_FACTOR;
  if (distanceKm > PARCEL_LIMITS.maxDistanceKm) {
    throw new HttpError(
      422,
      PARCEL_ERROR.TOO_FAR,
      "Same-day delivery is within one city: those places are too far apart.",
    );
  }
  const pricing = await getPricing();
  return {
    distanceKm: Math.round(distanceKm * 10) / 10,
    deliveryChargePence: deliveryChargeFor(pricing, parcelType, distanceKm),
    free: pricing.free,
  };
}

/* ------------------------------------------------------------------ */
/* Reading                                                              */
/* ------------------------------------------------------------------ */

/** The parcels someone may see on the site: a customer's own, a rider's jobs, all for staff. */
function scope(viewer: Viewer): Prisma.ParcelWhereInput {
  // Sandbox parcels (booked with TEST API credentials) are only for the partner API.
  if (viewer.role === "admin") return { isTest: false };
  if (viewer.role === "rider") return { riderId: viewer.id, isTest: false };
  return { customerId: viewer.id, isTest: false };
}

export async function listParcels(
  viewer: Viewer,
  options: { status?: "active" | "done"; limit?: number } = {},
): Promise<Parcel[]> {
  const status: Prisma.ParcelWhereInput =
    options.status === "active"
      ? {
          status: {
            in: viewer.role === "rider" ? [...ACTIVE_STATUSES] : ["PENDING", ...ACTIVE_STATUSES],
          },
        }
      : options.status === "done"
        ? { status: { in: ["DELIVERED", "CANCELLED"] } }
        : {};
  const rows = await prisma.parcel.findMany({
    where: { ...scope(viewer), ...status },
    orderBy: { createdAt: "desc" },
    take: Math.min(options.limit ?? 50, 100),
  });
  return viewParcels(rows, viewer);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getParcel(viewer: Viewer, id: string): Promise<Parcel> {
  if (!UUID.test(id)) throw HttpError.notFound("Parcel not found.");
  const row = await prisma.parcel.findFirst({ where: { id, ...scope(viewer) } });
  if (!row) throw HttpError.notFound("Parcel not found.");
  return viewParcel(row, viewer);
}

export async function parcelStats(viewer: Viewer): Promise<ParcelStats> {
  const groups = await prisma.parcel.groupBy({
    by: ["status"],
    where: scope(viewer),
    _count: { _all: true },
  });
  const count = (statuses: readonly ParcelStatus[]) =>
    groups
      .filter((group) => statuses.includes(group.status))
      .reduce((sum, group) => sum + group._count._all, 0);

  let codOwedPence = 0;
  if (viewer.role === "rider") {
    const owed = await prisma.parcel.aggregate({
      where: {
        riderId: viewer.id,
        status: "DELIVERED",
        codCollectedAt: { not: null },
        codSettledAt: null,
      },
      _sum: { codPence: true },
    });
    codOwedPence = owed._sum.codPence ?? 0;
  }

  return {
    total: groups.reduce((sum, group) => sum + group._count._all, 0),
    active: count(viewer.role === "rider" ? ACTIVE_STATUSES : ["PENDING", ...ACTIVE_STATUSES]),
    delivered: count(["DELIVERED"]),
    cancelled: count(["CANCELLED"]),
    codOwedPence,
  };
}

/* ------------------------------------------------------------------ */
/* Cancel                                                               */
/* ------------------------------------------------------------------ */

/** Cancels a parcel (its customer, or staff). Too late once collected. */
export async function cancelParcel(
  actor: Actor & { id: string },
  id: string,
  reason?: string,
): Promise<Parcel> {
  if (!UUID.test(id)) throw HttpError.notFound("Parcel not found.");
  const result = await updateParcelStatus(id, "CANCELLED", actor, { reason });
  if (!result.ok) throw statusError(result);
  await afterStatusChange({
    parcelId: id,
    from: result.from,
    to: "CANCELLED",
    actor,
    note: reason ?? null,
  });
  kickDispatch(); // a freed rider can take the next job
  return getParcel({ id: actor.id, role: actor.role === "admin" ? "admin" : "customer" }, id);
}

/* ------------------------------------------------------------------ */
/* Public tracking                                                      */
/* ------------------------------------------------------------------ */

/** For anyone with the tracking code: status and areas, no phones or addresses. */
export async function publicTracking(code: string): Promise<PublicTracking> {
  const trackingCode = code.trim().toUpperCase();
  if (!/^PCL-[A-Z0-9]{6}$/.test(trackingCode))
    throw HttpError.notFound("No parcel with that tracking code.");
  const row = await prisma.parcel.findUnique({ where: { trackingCode } });
  if (!row) throw HttpError.notFound("No parcel with that tracking code.");
  const rider = row.riderId ? await findUser(row.riderId) : null;
  const iso = (date: Date | null) => (date ? date.toISOString() : null);
  return {
    trackingCode: row.trackingCode,
    status: row.status as ParcelStatus,
    pickupArea: postcodeArea(row.pickupPostcode),
    dropArea: postcodeArea(row.dropPostcode),
    riderFirstName: rider ? (rider.name.split(" ")[0] ?? rider.name) : null,
    createdAt: row.createdAt.toISOString(),
    assignedAt: iso(row.assignedAt),
    pickedUpAt: iso(row.pickedUpAt),
    inTransitAt: iso(row.inTransitAt),
    deliveredAt: iso(row.deliveredAt),
    cancelledAt: iso(row.cancelledAt),
  };
}
