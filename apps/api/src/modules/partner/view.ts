import { isActive, type Parcel, type ParcelStatus } from "@parcelo/shared";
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

/** What a webhook says happened. */
export type PartnerEvent = {
  id: string;
  type: "parcel.status_changed";
  createdAt: string;
  data: { previousStatus: ParcelStatus | null; parcel: PartnerParcel };
};
