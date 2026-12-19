import {
  isActive,
  type Parcel,
  type ParcelStatus,
  type ParcelType,
  type UserRole,
} from "@parcelo/shared";
import type { Parcel as ParcelRow } from "../../../generated/pg/client";
import { findUsers } from "../users";

/** Who is looking: decides what a parcel view shows. */
export type Viewer = { id: string; role: UserRole };

const iso = (date: Date | null) => (date ? date.toISOString() : null);

/**
 * Parcels as the API shows them. The delivery code goes only to the customer
 * (and staff): the rider must get it from the receiver at the door. The
 * rider's phone shows while the job is active, or to staff.
 */
export async function viewParcels(rows: ParcelRow[], viewer: Viewer): Promise<Parcel[]> {
  const riders = await findUsers(rows.flatMap((row) => (row.riderId ? [row.riderId] : [])));
  return rows.map((row) => {
    const rider = row.riderId ? riders.get(row.riderId) : undefined;
    const status = row.status as ParcelStatus;
    const seesOtp =
      viewer.role === "admin" || (viewer.role === "customer" && row.customerId === viewer.id);
    const seesPhone = viewer.role === "admin" || isActive(status);
    return {
      id: row.id,
      trackingCode: row.trackingCode,
      status,
      parcelType: row.parcelType as ParcelType,
      weightGrams: row.weightGrams,
      note: row.note,
      pickup: {
        name: row.pickupName,
        phone: row.pickupPhone,
        address: row.pickupAddress,
        postcode: row.pickupPostcode,
        lat: row.pickupLat,
        lng: row.pickupLng,
      },
      drop: {
        name: row.receiverName,
        phone: row.receiverPhone,
        address: row.dropAddress,
        postcode: row.dropPostcode,
        lat: row.dropLat,
        lng: row.dropLng,
      },
      distanceKm: Math.round(row.distanceKm * 10) / 10,
      deliveryChargePence: row.deliveryChargePence,
      codPence: row.codPence,
      deliveryOtp: seesOtp ? row.deliveryOtp : null,
      rider: rider
        ? { name: rider.name, phone: seesPhone ? rider.phone : null, image: rider.image }
        : null,
      createdAt: row.createdAt.toISOString(),
      assignedAt: iso(row.assignedAt),
      pickedUpAt: iso(row.pickedUpAt),
      inTransitAt: iso(row.inTransitAt),
      deliveredAt: iso(row.deliveredAt),
      cancelledAt: iso(row.cancelledAt),
    };
  });
}

export async function viewParcel(row: ParcelRow, viewer: Viewer): Promise<Parcel> {
  return (await viewParcels([row], viewer))[0]!;
}
