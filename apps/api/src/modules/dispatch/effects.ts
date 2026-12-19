import { SOCKET_EVENTS, type ParcelStatus, type ParcelUpdateEvent } from "@parcelo/shared";
import { logger } from "../../lib/logger";
import { sendMailInBackground } from "../../lib/mailer";
import { prisma } from "../../lib/prisma";
import { notifyPartner } from "../partner/webhooks";
import { emitToAdmins, emitToParcel, emitToUser } from "../realtime";
import { recordParcelEvent, type ChangedBy } from "../tracking";
import { findUsers } from "../users";
import { deliveredEmail, riderAssignedEmail } from "./emails";
import { lastLocation } from "./locations";
import type { Actor } from "./transitions";

/**
 * What happens after a status change has COMMITTED in Postgres: the history
 * entry in MongoDB, live pushes, and emails. None of it can undo the change,
 * so a failure here is logged and the request still succeeds.
 */
export function changedBy(actor: Actor): ChangedBy {
  return { type: actor.role.toUpperCase() as ChangedBy["type"], id: actor.id };
}

export async function afterStatusChange(change: {
  parcelId: string;
  from: ParcelStatus | null;
  to: ParcelStatus;
  actor: Actor;
  note?: string | null;
}): Promise<void> {
  try {
    const parcel = await prisma.parcel.findUnique({
      where: { id: change.parcelId },
      select: {
        trackingCode: true,
        customerId: true,
        riderId: true,
        deliveryOtp: true,
        receiverName: true,
        isTest: true,
      },
    });
    if (!parcel) return;

    const location =
      change.actor.role === "rider" && change.actor.id ? await lastLocation(change.actor.id) : null;
    await recordParcelEvent({
      parcelId: change.parcelId,
      kind: "STATUS",
      from: change.from,
      to: change.to,
      changedBy: changedBy(change.actor),
      location,
      note: change.note ?? null,
    });

    const event: ParcelUpdateEvent = {
      parcelId: change.parcelId,
      trackingCode: parcel.trackingCode,
      status: change.to,
    };
    emitToUser(parcel.customerId, SOCKET_EVENTS.PARCEL_UPDATE, event);
    emitToParcel(change.parcelId, SOCKET_EVENTS.PARCEL_UPDATE, event);
    if (parcel.riderId) {
      emitToUser(parcel.riderId, SOCKET_EVENTS.PARCEL_UPDATE, event);
      emitToUser(parcel.riderId, SOCKET_EVENTS.RIDER_SYNC);
    }
    emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
    // Booked through the partner API: tell the partner's server too.
    void notifyPartner(change.parcelId, change.from).catch((error: unknown) =>
      logger.error({ err: error, parcelId: change.parcelId }, "Partner webhook failed"),
    );

    // Sandbox parcels email nobody: only the partner's webhook hears of them.
    if (!parcel.isTest && (change.to === "ASSIGNED" || change.to === "DELIVERED")) {
      const people = await findUsers([
        parcel.customerId,
        ...(parcel.riderId ? [parcel.riderId] : []),
      ]);
      const customer = people.get(parcel.customerId);
      const rider = parcel.riderId ? people.get(parcel.riderId) : undefined;
      if (customer && change.to === "ASSIGNED" && rider) {
        sendMailInBackground(
          riderAssignedEmail({
            to: customer.email,
            trackingCode: parcel.trackingCode,
            riderName: rider.name,
            riderPhone: rider.phone,
            deliveryOtp: parcel.deliveryOtp,
          }),
        );
      }
      if (customer && change.to === "DELIVERED") {
        sendMailInBackground(
          deliveredEmail({
            to: customer.email,
            trackingCode: parcel.trackingCode,
            receiverName: parcel.receiverName,
          }),
        );
      }
    }
  } catch (error) {
    logger.error(
      { err: error, parcelId: change.parcelId, to: change.to },
      "After-change work failed",
    );
  }
}
