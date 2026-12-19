import { logger } from "../../lib/logger";
import { db } from "../../lib/mongo";

/**
 * The parcel history log, in MongoDB. Postgres holds the current state and
 * decides every change; after a change commits there, it is recorded here
 * for the tracking timeline and for support. Only written and read: nothing
 * competes over it, so it needs no transactions.
 */
export type ChangedBy = { type: "CUSTOMER" | "RIDER" | "ADMIN" | "SYSTEM"; id: string | null };

export type ParcelEvent = {
  parcelId: string;
  /** STATUS: the status moved. OFFER: an offer opened or closed. ALERT: no rider found. */
  kind: "STATUS" | "OFFER" | "ALERT";
  from: string | null;
  to: string;
  changedBy: ChangedBy;
  /** Where the rider was, when a rider made the change. */
  location?: { type: "Point"; coordinates: [number, number] } | null;
  note?: string | null;
  at: Date;
};

const events = () => db.collection<ParcelEvent>("parcel_status_history");

export async function ensureTrackingIndexes(): Promise<void> {
  await events().createIndex({ parcelId: 1, at: 1 });
}

/**
 * Records an event after its Postgres change has committed. A failure here
 * is logged, never thrown: the change itself already happened, and Postgres
 * is the source of truth.
 */
export async function recordParcelEvent(event: Omit<ParcelEvent, "at">): Promise<void> {
  try {
    await events().insertOne({ ...event, at: new Date() });
  } catch (error) {
    logger.error(
      { err: error, parcelId: event.parcelId, to: event.to },
      "Parcel history not saved",
    );
  }
}

export async function parcelHistory(parcelId: string): Promise<ParcelEvent[]> {
  return events()
    .find({ parcelId }, { projection: { _id: 0 } })
    .sort({ at: 1 })
    .toArray();
}
