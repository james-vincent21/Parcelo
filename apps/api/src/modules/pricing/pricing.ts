import { z } from "zod";
import { DEFAULT_PRICING, PARCEL_TYPES, type PricingSettings } from "@parcelo/shared";
import { prisma, type Db } from "../../lib/prisma";

/**
 * Delivery prices, set by staff in the admin panel and stored in Postgres
 * (settings table, key "pricing"). Each parcel keeps the charge it was booked
 * at, so changing prices never changes existing parcels.
 */
const KEY = "pricing";

const pence = z.number().int().min(0).max(100_000);

export const pricingSchema = z.object({
  free: z.boolean(),
  basePence: z.object(
    Object.fromEntries(PARCEL_TYPES.map((type) => [type, pence])) as Record<
      (typeof PARCEL_TYPES)[number],
      typeof pence
    >,
  ),
  includedMiles: z.number().min(0).max(100),
  perMilePence: pence,
});

let cache: { value: PricingSettings; at: number } | null = null;
const CACHE_MS = 5_000;

export async function getPricing(db: Db = prisma): Promise<PricingSettings> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const row = await db.setting.findUnique({ where: { key: KEY } });
  const parsed = row ? pricingSchema.safeParse(row.value) : null;
  const value: PricingSettings = parsed?.success
    ? { ...parsed.data, updatedAt: row!.updatedAt.toISOString() }
    : DEFAULT_PRICING;
  cache = { value, at: Date.now() };
  return value;
}

export async function setPricing(
  input: z.infer<typeof pricingSchema>,
  adminId: string,
  db: Db = prisma,
): Promise<PricingSettings> {
  await db.setting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: input, updatedBy: adminId },
    update: { value: input, updatedBy: adminId },
  });
  cache = null;
  return getPricing(db);
}
