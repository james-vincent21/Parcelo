import { connectMongo, db } from "../src/lib/mongo";
import { prisma } from "../src/lib/prisma";
import { connectRedis, redis } from "../src/lib/redis";
import { goOnline } from "../src/modules/dispatch";
import { createParcel, type CreateParcelInput, type Places } from "../src/modules/parcels";

/** Real databases, emptied between tests. */
export async function connectAll() {
  await Promise.all([connectMongo(), connectRedis()]);
}

export async function resetAll() {
  await prisma.$executeRawUnsafe(
    `truncate parcelo.parcel_offers, parcelo.riders, parcelo.parcels, parcelo.api_keys, parcelo.settings restart identity cascade`,
  );
  await Promise.all([
    db.collection("rider_locations").deleteMany({}),
    db.collection("parcel_status_history").deleteMany({}),
    db.collection("chat_messages").deleteMany({}),
    redis.flushdb(),
  ]);
}

export const LONDON = {
  // Trafalgar Square, and Shoreditch.
  pickup: { lat: 51.508, lng: -0.128, postcode: "WC2N 5DN" },
  drop: { lat: 51.5265, lng: -0.0789, postcode: "E1 6AN" },
} satisfies Places;

export const INPUT: CreateParcelInput = {
  pickup: {
    name: "Sam Sender",
    phone: "07700 900001",
    address: "1 Strand, London",
    postcode: "WC2N 5DN",
  },
  drop: {
    name: "Rita Receiver",
    phone: "07700 900002",
    address: "2 Shoreditch High St, London",
    postcode: "E1 6AN",
  },
  parcelType: "SMALL",
  weightGrams: 1200,
  note: null,
  codPence: 0,
};

export async function newParcel(customerId = "customer-1", input: Partial<CreateParcelInput> = {}) {
  return createParcel(customerId, { ...INPUT, ...input }, LONDON);
}

export async function onlineRiders(count: number, prefix = "rider") {
  const ids = Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);
  for (const id of ids) await goOnline(id, new Date(Date.now() + 8 * 3600_000));
  return ids;
}

export { prisma, db, redis };
