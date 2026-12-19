import { prisma } from "../../lib/prisma";
import { riderPoints } from "../dispatch";
import type { AreaPoint } from "./geocode";

/**
 * Where we already work: riders' points and the stops of recent parcels.
 * When a typed place could be in several countries ("1230" is in Dhaka and
 * in Buenos Aires), the one near these is the one meant. A rider counts
 * three times as much as a past parcel, so one parcel put in the wrong
 * country doesn't drag the next ones there. Empty on a brand new install,
 * and then the best text match is used.
 */
export async function serviceArea(): Promise<AreaPoint[]> {
  const [riders, parcels] = await Promise.all([
    riderPoints(),
    prisma.parcel.findMany({
      where: { isTest: false },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { pickupLat: true, pickupLng: true },
    }),
  ]);
  return [
    ...riders.map((point) => ({ ...point, weight: 3 })),
    ...parcels.map((p) => ({ lat: p.pickupLat, lng: p.pickupLng })),
  ];
}
