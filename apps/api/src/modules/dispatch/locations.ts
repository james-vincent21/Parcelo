import { LIVE_LAST_SEEN_MINUTES } from "@parcelo/shared";
import { MongoServerError } from "mongodb";
import { db } from "../../lib/mongo";

/**
 * Riders' live locations, in MongoDB: written every few seconds by each
 * online rider's browser, and searched by distance with a 2dsphere index.
 * A slightly old location does no harm; Postgres still decides who gets the
 * job. MongoDB only suggests who is near.
 */
type LocationDoc = {
  /** The rider's user id: one document per rider. */
  _id: string;
  location: { type: "Point"; coordinates: [lng: number, lat: number] };
  accuracyM: number | null;
  /** When the rider's device took the reading (the device's clock). */
  recordedAt: Date;
  /** When the server got it (the server's clock): how fresh it is. */
  receivedAt: Date;
  /**
   * live: the browser sends GPS while the page is open; used for
   * LIVE_LAST_SEEN_MINUTES after the last reading. fixed: the rider said where they'll wait (a
   * postcode) and for how long; valid until `expiresAt`. Browsers can't send
   * GPS from the background, so fixed lets riders close the page.
   */
  mode?: "live" | "fixed";
  /** fixed: the postcode the rider chose. */
  label?: string | null;
  expiresAt?: Date | null;
};

export type RiderLocation = {
  mode: "live" | "fixed";
  label: string | null;
  lat: number;
  lng: number;
  updatedAt: Date;
};

const locations = () => db.collection<LocationDoc>("rider_locations");

/** A live reading older than this is left out of dispatch (the GPS stopped). */
export const LOCATION_FRESH_SECONDS = LIVE_LAST_SEEN_MINUTES * 60;

export async function ensureLocationIndexes(): Promise<void> {
  await locations().createIndex({ location: "2dsphere" });
}

export type LocationReading = {
  lat: number;
  lng: number;
  accuracyM: number | null;
  recordedAt: Date;
};

/**
 * Saves a reading only if it's newer than the one stored. On a slow network
 * an older reading can arrive after a newer one; it must not move the rider
 * back to where they were.
 *
 * The filter matches only an older stored reading. If the stored one is newer,
 * nothing matches, the upsert tries to insert a second document with the same
 * _id, and MongoDB refuses it: that refusal means "stale, ignored".
 */
export async function saveLocation(
  riderId: string,
  reading: LocationReading,
): Promise<"saved" | "stale"> {
  try {
    await locations().updateOne(
      {
        _id: riderId,
        $or: [
          { recordedAt: { $lt: reading.recordedAt } },
          // A stored time from a phone clock running ahead never blocks the next one.
          { recordedAt: { $gt: new Date(Date.now() + 5 * 60_000) } },
        ],
      },
      {
        $set: {
          location: { type: "Point", coordinates: [reading.lng, reading.lat] },
          accuracyM: reading.accuracyM,
          recordedAt: reading.recordedAt,
          receivedAt: new Date(),
          mode: "live",
          label: null,
          expiresAt: null,
        },
      },
      { upsert: true },
    );
    return "saved";
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return "stale";
    throw error;
  }
}

/**
 * "I'm waiting here until then": a fixed point that counts as fresh until
 * `until`, whatever the browser does. Replaces any live reading.
 */
export async function setFixedLocation(
  riderId: string,
  place: { lat: number; lng: number; postcode: string },
  until: Date,
): Promise<void> {
  const now = new Date();
  await locations().replaceOne(
    { _id: riderId },
    {
      location: { type: "Point", coordinates: [place.lng, place.lat] },
      accuracyM: null,
      recordedAt: now,
      receivedAt: now,
      mode: "fixed",
      label: place.postcode,
      expiresAt: until,
    },
    { upsert: true },
  );
}

/** Where riders are, for their dashboard and the admin board. */
export async function riderLocations(riderIds: string[]): Promise<Map<string, RiderLocation>> {
  if (riderIds.length === 0) return new Map();
  const docs = await locations()
    .find({ _id: { $in: riderIds } })
    .toArray();
  return new Map(
    docs.map((doc) => [
      doc._id,
      {
        mode: doc.mode ?? "live",
        label: doc.label ?? null,
        lat: doc.location.coordinates[1],
        lng: doc.location.coordinates[0],
        updatedAt: doc.receivedAt,
      },
    ]),
  );
}

/** Where riders are or last were, online or not: our working area on the map. */
export async function riderPoints(limit = 200): Promise<{ lat: number; lng: number }[]> {
  const docs = await locations()
    .find({}, { projection: { location: 1 } })
    .sort({ receivedAt: -1 })
    .limit(limit)
    .toArray();
  return docs.map((doc) => ({
    lat: doc.location.coordinates[1],
    lng: doc.location.coordinates[0],
  }));
}

/** The rider's last stored point, for the status history. */
export async function lastLocation(riderId: string) {
  const doc = await locations().findOne({ _id: riderId }, { projection: { location: 1 } });
  return doc?.location ?? null;
}

/** Removes a rider from the map when they go offline. */
export async function clearLocation(riderId: string): Promise<void> {
  await locations().deleteOne({ _id: riderId });
}

export type NearbyRider = {
  riderId: string;
  distanceKm: number;
  mode: "live" | "fixed";
  /** Seconds since the last location reached us. */
  lastSeenSeconds: number;
};

/**
 * Riders within `radiusKm` of a point, nearest first, with a fresh location.
 * These are suggestions only: whether a rider is free is checked in Postgres.
 */
export async function nearbyRiders(
  point: { lat: number; lng: number },
  radiusKm: number,
  limit = 25,
): Promise<NearbyRider[]> {
  const freshSince = new Date(Date.now() - LOCATION_FRESH_SECONDS * 1000);
  const docs = await locations()
    .aggregate<{ _id: string; distanceM: number; mode?: "live" | "fixed"; receivedAt: Date }>([
      {
        $geoNear: {
          near: { type: "Point", coordinates: [point.lng, point.lat] },
          key: "location",
          distanceField: "distanceM",
          maxDistance: radiusKm * 1000,
          spherical: true,
          // Live GPS seen in the last few minutes, or a fixed spot that hasn't run out.
          query: {
            $or: [
              { mode: { $ne: "fixed" }, receivedAt: { $gte: freshSince } },
              { mode: "fixed", expiresAt: { $gt: new Date() } },
            ],
          },
        },
      },
      { $limit: limit },
      { $project: { distanceM: 1, mode: 1, receivedAt: 1 } },
    ])
    .toArray();
  return docs.map((doc) => ({
    riderId: doc._id,
    distanceKm: doc.distanceM / 1000,
    mode: doc.mode ?? "live",
    lastSeenSeconds: Math.max(0, (Date.now() - doc.receivedAt.getTime()) / 1000),
  }));
}
