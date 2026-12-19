import { z } from "zod";
import { DEFAULT_DISPATCH_AREA, DISPATCH_AREA_LIMITS, type DispatchArea } from "@parcelo/shared";
import { prisma, type Db } from "../../lib/prisma";

/**
 * The rider search area, set by staff (settings table, key "dispatch_area").
 * A parcel is only ever offered to riders within maxRadiusKm of its pickup,
 * however long it waits: a rider across town never sees it. If nobody is in
 * range, staff are alerted and can assign by hand.
 */
const KEY = "dispatch_area";

export const dispatchAreaSchema = z.object({
  maxRadiusKm: z.number().min(DISPATCH_AREA_LIMITS.minKm).max(DISPATCH_AREA_LIMITS.maxKm),
});

let cache: { value: DispatchArea; at: number } | null = null;
const CACHE_MS = 5_000;

export async function getDispatchArea(db: Db = prisma): Promise<DispatchArea> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const row = await db.setting.findUnique({ where: { key: KEY } });
  const parsed = row ? dispatchAreaSchema.safeParse(row.value) : null;
  const value: DispatchArea = parsed?.success
    ? { ...parsed.data, updatedAt: row!.updatedAt.toISOString() }
    : DEFAULT_DISPATCH_AREA;
  cache = { value, at: Date.now() };
  return value;
}

export async function setDispatchArea(
  input: z.infer<typeof dispatchAreaSchema>,
  adminId: string,
  db: Db = prisma,
): Promise<DispatchArea> {
  await db.setting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: input, updatedBy: adminId },
    update: { value: input, updatedBy: adminId },
  });
  cache = null;
  return getDispatchArea(db);
}
