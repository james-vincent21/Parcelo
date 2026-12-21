import {
  isActive,
  type ChatMessage,
  type Parcel,
  type PartnerChatFrom,
  type ParcelStatus,
} from "@parcelo/shared";
import type { Parcel as ParcelRow } from "../../../generated/pg/client";
import { env } from "../../config/env";
import { viewParcels } from "../parcels/view";

/**
 * A parcel as a partner sees it: what its customer account sees (the
 * delivery code included, for the partner to give the receiver), plus the
 * partner's own order number, a public tracking link, and whether it's a
 * sandbox parcel (booked with test credentials).
 */
export type PartnerParcel = Parcel & {
  externalRef: string | null;
  trackingUrl: string;
  test: boolean;
};

/** The pretend rider on simulated sandbox parcels (a riders row, never a real account). */
export const SANDBOX_RIDER_ID = "sandbox-rider";

/** Parcels of one account (a partner only ever sees its own). */
export async function viewPartnerParcels(rows: ParcelRow[]): Promise<PartnerParcel[]> {
  if (rows.length === 0) return [];
  const views = await viewParcels(rows, { id: rows[0]!.customerId, role: "customer" });
  return views.map((view, i) => ({
    ...view,
    rider:
      rows[i]!.riderId === SANDBOX_RIDER_ID
        ? {
            name: "Test Rider",
            phone: isActive(view.status) ? "+44 7700 900000" : null,
            image: null,
          }
        : view.rider,
    externalRef: rows[i]!.externalRef,
    test: rows[i]!.isTest,
    trackingUrl: `${env.WEB_ORIGIN}/track?code=${encodeURIComponent(view.trackingCode)}`,
  }));
}

export async function viewPartnerParcel(row: ParcelRow): Promise<PartnerParcel> {
  return (await viewPartnerParcels([row]))[0]!;
}

/**
 * A chat message as a partner sees it: who wrote it (the partner's customer
 * or pickup side, the rider, or Parcelo staff) and the name shown, never
 * anyone's internal user id.
 */
export type PartnerChatMessage = {
  id: string;
  trackingCode: string;
  externalRef: string | null;
  from: PartnerChatFrom | "rider" | "staff";
  name: string;
  body: string;
  at: string;
};

export function viewPartnerMessage(
  message: ChatMessage,
  parcel: Pick<ParcelRow, "trackingCode" | "externalRef">,
): PartnerChatMessage {
  const from =
    message.senderRole === "rider"
      ? "rider"
      : message.senderRole === "admin"
        ? "staff"
        : (message.partnerFrom ?? "customer");
  return {
    id: message.id,
    trackingCode: parcel.trackingCode,
    externalRef: parcel.externalRef,
    from,
    name: message.senderName,
    body: message.body,
    at: message.at,
  };
}

/** What a webhook says happened. */
export type PartnerEvent = { id: string; createdAt: string } & (
  | {
      type: "parcel.status_changed";
      data: { previousStatus: ParcelStatus | null; parcel: PartnerParcel };
    }
  | {
      type: "parcel.message_created";
      data: { message: PartnerChatMessage; parcel: PartnerParcel };
    }
);
