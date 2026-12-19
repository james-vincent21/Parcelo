/**
 * Demo data for development: 3 customers, 8 approved riders around London
 * (online, with locations), and 5 parcels waiting for a rider.
 *
 *   pnpm --filter @parcelo/api db:seed
 *
 * Every seeded account has an @seed.parcelo.test email and the password
 * below, and can log in. Running it again replaces the previous seed data;
 * nothing else is touched. Refuses to run in production.
 *
 * Riders are online for 8 hours at a fixed spot in their area, so the
 * dispatcher offers the seeded parcels to them as soon as the API runs.
 */
import { ObjectId } from "mongodb";
import { env } from "../src/config/env";
import { closeMongo, connectMongo, db } from "../src/lib/mongo";
import { closePostgres, prisma } from "../src/lib/prisma";
import { closeRedis, connectRedis } from "../src/lib/redis";
import { hashPassword } from "../src/modules/auth";
import { goOnline, setFixedLocation } from "../src/modules/dispatch";
import { createParcel } from "../src/modules/parcels";

const DOMAIN = "seed.parcelo.test";
const PASSWORD = "Parcelo-Seed-2026";

const CUSTOMERS = [
  { name: "Amelia Clarke", phone: "07700 900101" },
  { name: "Oliver Patel", phone: "07700 900102" },
  { name: "Grace Okafor", phone: "07700 900103" },
];

// Two riders in each of four areas.
const AREAS = {
  Westminster: { lat: 51.4995, lng: -0.1248, postcode: "SW1A 2AA" },
  Camden: { lat: 51.539, lng: -0.1426, postcode: "NW1 8NH" },
  Shoreditch: { lat: 51.5265, lng: -0.0789, postcode: "E1 6AN" },
  Brixton: { lat: 51.4613, lng: -0.1156, postcode: "SW2 1RW" },
} as const;

const RIDERS = [
  { name: "Ravi Sharma", area: "Westminster" },
  { name: "Chloe Evans", area: "Westminster" },
  { name: "Kwame Mensah", area: "Camden" },
  { name: "Sophie Turner", area: "Camden" },
  { name: "Tomasz Nowak", area: "Shoreditch" },
  { name: "Aisha Rahman", area: "Shoreditch" },
  { name: "Liam O'Brien", area: "Brixton" },
  { name: "Mei Chen", area: "Brixton" },
] as const;

const PARCELS: {
  from: keyof typeof AREAS;
  to: keyof typeof AREAS;
  type: "DOCUMENT" | "SMALL" | "MEDIUM" | "FRAGILE";
  grams: number;
  codPence: number;
}[] = [
  { from: "Westminster", to: "Camden", type: "DOCUMENT", grams: 200, codPence: 0 },
  { from: "Camden", to: "Shoreditch", type: "SMALL", grams: 1500, codPence: 2499 },
  { from: "Shoreditch", to: "Brixton", type: "MEDIUM", grams: 6000, codPence: 0 },
  { from: "Brixton", to: "Westminster", type: "FRAGILE", grams: 2500, codPence: 4500 },
  { from: "Westminster", to: "Shoreditch", type: "SMALL", grams: 900, codPence: 0 },
];

const email = (name: string) => `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@${DOMAIN}`;

async function createUser(name: string, role: "customer" | "rider", phone: string, hash: string) {
  const _id = new ObjectId();
  const now = new Date();
  await db.collection("user").insertOne({
    _id,
    name,
    email: email(name),
    emailVerified: true,
    image: null,
    phone,
    role,
    riderStatus: role === "rider" ? "approved" : null,
    createdAt: now,
    updatedAt: now,
  });
  await db.collection("account").insertOne({
    _id: new ObjectId(),
    accountId: _id.toHexString(),
    providerId: "credential",
    userId: _id,
    password: hash,
    createdAt: now,
    updatedAt: now,
  });
  return _id.toHexString();
}

async function removePreviousSeed() {
  const old = await db
    .collection("user")
    .find({ email: { $regex: `@${DOMAIN.replace(/\./g, "\\.")}$` } }, { projection: { _id: 1 } })
    .toArray();
  const ids = old.map((user) => user._id.toHexString());
  if (ids.length === 0) return;

  const parcels = await prisma.parcel.findMany({
    where: { OR: [{ customerId: { in: ids } }, { riderId: { in: ids } }] },
    select: { id: true },
  });
  const parcelIds = parcels.map((parcel) => parcel.id);
  await prisma.$transaction([
    prisma.rider.updateMany({
      where: { id: { in: ids } },
      data: { state: "OFFLINE", currentParcelId: null },
    }),
    prisma.parcelOffer.deleteMany({
      where: { OR: [{ parcelId: { in: parcelIds } }, { riderId: { in: ids } }] },
    }),
    prisma.parcel.deleteMany({ where: { id: { in: parcelIds } } }),
    prisma.rider.deleteMany({ where: { id: { in: ids } } }),
  ]);
  await Promise.all([
    db.collection("user").deleteMany({ _id: { $in: old.map((user) => user._id) } }),
    db.collection("account").deleteMany({ userId: { $in: old.map((user) => user._id) } }),
    db.collection("session").deleteMany({ userId: { $in: old.map((user) => user._id) } }),
    db.collection("rider_locations").deleteMany({ _id: { $in: ids as never[] } }),
    db.collection("parcel_status_history").deleteMany({ parcelId: { $in: parcelIds } }),
    db.collection("chat_messages").deleteMany({ parcelId: { $in: parcelIds } }),
  ]);
  console.log(`Removed the previous seed: ${ids.length} accounts, ${parcelIds.length} parcels.`);
}

async function main() {
  if (env.NODE_ENV === "production") throw new Error("Refusing to seed a production database.");
  await Promise.all([connectMongo(), connectRedis()]);
  await removePreviousSeed();

  const hash = await hashPassword(PASSWORD);

  const customers: string[] = [];
  for (const customer of CUSTOMERS)
    customers.push(await createUser(customer.name, "customer", customer.phone, hash));

  for (const [i, rider] of RIDERS.entries()) {
    const id = await createUser(
      rider.name,
      "rider",
      `07700 9002${String(i).padStart(2, "0")}`,
      hash,
    );
    // Online for 8 hours at a fixed spot, so they stay available with no browser open.
    const until = new Date(Date.now() + 8 * 3600_000);
    await goOnline(id, until);
    // Spread the two riders of an area a few hundred metres apart.
    const centre = AREAS[rider.area];
    const jitter = (i % 2 === 0 ? 1 : -1) * 0.003;
    await setFixedLocation(
      id,
      { lat: centre.lat + jitter, lng: centre.lng - jitter, postcode: centre.postcode },
      until,
    );
  }

  for (const [i, parcel] of PARCELS.entries()) {
    const customerId = customers[i % customers.length]!;
    const customer = CUSTOMERS[i % CUSTOMERS.length]!;
    const from = AREAS[parcel.from];
    const to = AREAS[parcel.to];
    await createParcel(
      customerId,
      {
        pickup: {
          name: customer.name,
          phone: customer.phone,
          address: `${10 + i} High Street, ${parcel.from}, London`,
          postcode: from.postcode,
        },
        drop: {
          name: "Jordan Smith",
          phone: "07700 900199",
          address: `${20 + i} Market Road, ${parcel.to}, London`,
          postcode: to.postcode,
        },
        parcelType: parcel.type,
        weightGrams: parcel.grams,
        note: null,
        codPence: parcel.codPence,
      },
      { pickup: from, drop: to },
    );
  }

  console.log(
    `Seeded ${CUSTOMERS.length} customers, ${RIDERS.length} riders (online), ${PARCELS.length} pending parcels.`,
  );
  console.log(`Log in as any of them with the password ${PASSWORD}, for example:`);
  console.log(`  customer: ${email(CUSTOMERS[0]!.name)}\n  rider:    ${email(RIDERS[0]!.name)}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.allSettled([closeMongo(), closePostgres(), closeRedis()]);
  });
