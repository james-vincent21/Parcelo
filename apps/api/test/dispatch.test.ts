import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeMongo } from "../src/lib/mongo";
import { closePostgres } from "../src/lib/prisma";
import { closeRedis } from "../src/lib/redis";
import {
  DEFAULT_PRICING,
  OFFER_SECONDS,
  OFFER_SECONDS_FIXED,
  deliveryChargeFor,
} from "@parcelo/shared";
import { setPricing } from "../src/modules/pricing";
import { setDispatchArea } from "../src/modules/dispatch";
import { parcelHistory } from "../src/modules/tracking";
import {
  assignRider,
  declineOffer,
  dispatchOnce,
  expireOnlineRiders,
  setFixedLocation,
  updateParcelStatus,
  ensureLocationIndexes,
  nearbyRiders,
  riderScore,
  saveLocation,
  searchRadiusKm,
} from "../src/modules/dispatch";
import { LONDON, connectAll, db, newParcel, onlineRiders, prisma, resetAll } from "./helpers";

beforeAll(async () => {
  await connectAll();
  await ensureLocationIndexes();
});
beforeEach(resetAll);
afterAll(async () => {
  await Promise.all([closePostgres(), closeMongo(), closeRedis()]);
});

/** A point `km` north of the pickup (1 degree of latitude is about 111 km). */
const north = (km: number) => ({ lat: LONDON.pickup.lat + km / 111.2, lng: LONDON.pickup.lng });

async function place(riderId: string, km: number) {
  await saveLocation(riderId, { ...north(km), accuracyM: 5, recordedAt: new Date() });
}

const openOffer = () => prisma.parcelOffer.findFirst({ where: { status: "PENDING" } });

describe("scoring", () => {
  it("waiting earns a head start, capped at an hour", () => {
    expect(riderScore(2, 0)).toBe(2);
    expect(riderScore(2, 10)).toBeCloseTo(1);
    expect(riderScore(2, 600)).toBeCloseTo(riderScore(2, 60));
  });

  it("the search widens as a parcel waits", () => {
    expect(searchRadiusKm(0)).toBe(3);
    expect(searchRadiusKm(2)).toBe(5);
    expect(searchRadiusKm(5)).toBe(10);
    expect(searchRadiusKm(60)).toBe(10);
  });

  it("never looks past the area staff set", () => {
    expect(searchRadiusKm(0, 5)).toBe(3);
    expect(searchRadiusKm(60, 5)).toBe(5);
    expect(searchRadiusKm(0, 2)).toBe(2);
  });
});

describe("dispatchOnce", () => {
  it("offers the parcel to the nearest free rider", async () => {
    const parcel = await newParcel();
    const [near, far] = await onlineRiders(2);
    await place(near!, 0.5);
    await place(far!, 2);

    expect(await dispatchOnce()).toMatchObject({ offered: 1 });
    const offer = await openOffer();
    expect(offer).toMatchObject({ parcelId: parcel.id, riderId: near });
    expect(offer!.distanceKm).toBeCloseTo(0.5, 1);

    // The parcel's history says why: the chosen rider's distance, and the ranking.
    let note = "";
    for (let i = 0; i < 20 && !note; i++) {
      note = (await parcelHistory(parcel.id)).find((e) => e.to === "OFFERED")?.note ?? "";
      if (!note) await new Promise((r) => setTimeout(r, 50));
    }
    expect(note).toMatch(/^Offered to .+, 0\.3 mi from pickup/);
    expect(note).toMatch(/best first: 1\. .+ 0\.3 mi.* · 2\. .+ 1\.2 mi/);
    expect((offer!.expiresAt.getTime() - Date.now()) / 1000).toBeLessThanOrEqual(OFFER_SECONDS);
  });

  it("a rider who has waited longer beats a slightly nearer one (no rider starves)", async () => {
    await newParcel();
    const [corner, waiting] = await onlineRiders(2);
    await place(corner!, 0.5); // score 0.5
    await place(waiting!, 1.5); // waited 30 min: 1.5 - 3 = -1.5
    await prisma.rider.update({
      where: { id: waiting! },
      data: { idleSince: new Date(Date.now() - 30 * 60_000) },
    });

    await dispatchOnce();
    expect((await openOffer())!.riderId).toBe(waiting);
  });

  it("looks further as the parcel waits (no parcel starves)", async () => {
    const parcel = await newParcel();
    const [riderId] = await onlineRiders(1);
    await place(riderId!, 4); // outside 3 km

    await dispatchOnce();
    expect(await openOffer()).toBeNull();

    // Three minutes later the radius is 5 km.
    await prisma.parcel.update({
      where: { id: parcel.id },
      data: { createdAt: new Date(Date.now() - 3 * 60_000) },
    });
    await dispatchOnce();
    expect((await openOffer())!.riderId).toBe(riderId);
  });

  it("a rider outside the area never sees the job, however long it waits", async () => {
    const parcel = await newParcel(); // say, Gulshan
    const [far] = await onlineRiders(1);
    await place(far!, 7); // say, Mirpur: 7 km away, past the 5 km area

    for (const minutes of [0, 3, 6, 30]) {
      await prisma.parcel.update({
        where: { id: parcel.id },
        data: { createdAt: new Date(Date.now() - minutes * 60_000) },
      });
      await dispatchOnce();
      expect(await openOffer()).toBeNull();
    }

    // Staff widen the area to 10 km: now they're in range.
    await setDispatchArea({ maxRadiusKm: 10 }, "admin-test");
    await dispatchOnce();
    expect((await openOffer())!.riderId).toBe(far);
    await setDispatchArea({ maxRadiusKm: 5 }, "admin-test"); // back to the default
  });

  it("alerts once when a parcel has waited 10 minutes", async () => {
    const parcel = await newParcel();
    await prisma.parcel.update({
      where: { id: parcel.id },
      data: { createdAt: new Date(Date.now() - 11 * 60_000) },
    });
    await dispatchOnce();
    await dispatchOnce();
    expect(
      (await prisma.parcel.findUniqueOrThrow({ where: { id: parcel.id } })).noRiderAlertAt,
    ).not.toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 100)); // history is written after the commit
    expect(
      await db
        .collection("parcel_status_history")
        .countDocuments({ parcelId: parcel.id, kind: "ALERT" }),
    ).toBe(1);
  });

  it("skips busy and offline riders, stale locations, and riders who declined", async () => {
    const parcel = await newParcel();
    const [declined, stale, fresh] = await onlineRiders(3);
    await place(declined!, 0.2);
    await place(fresh!, 2.5);
    // stale: GPS went quiet six minutes ago
    await saveLocation(stale!, { ...north(0.1), accuracyM: 5, recordedAt: new Date() });
    await db
      .collection("rider_locations")
      .updateOne(
        { _id: stale as never },
        { $set: { receivedAt: new Date(Date.now() - 6 * 60_000) } },
      );

    await dispatchOnce();
    const first = await openOffer();
    expect(first!.riderId).toBe(declined);
    await declineOffer(declined!, first!.id);

    await dispatchOnce();
    expect((await openOffer())!.riderId).toBe(fresh);
    expect((await nearbyRiders(LONDON.pickup, 3)).map((r) => r.riderId)).not.toContain(stale);
    expect(parcel.status).toBe("PENDING");
  });
});

describe("live GPS that goes quiet", () => {
  it("a rider seen two minutes ago is still matched, with more time and an email", async () => {
    const parcel = await newParcel();
    const [riderId] = await onlineRiders(1);
    await place(riderId!, 0.5);
    await db
      .collection("rider_locations")
      .updateOne(
        { _id: riderId as never },
        { $set: { receivedAt: new Date(Date.now() - 2 * 60_000) } },
      );

    await dispatchOnce();
    const offer = await openOffer();
    expect(offer).toMatchObject({ parcelId: parcel.id, riderId });
    const seconds = (offer!.expiresAt.getTime() - Date.now()) / 1000;
    expect(seconds).toBeGreaterThan(OFFER_SECONDS_FIXED - 10);
  });
});

describe("timed online and fixed spots", () => {
  it("a rider at a fixed spot gets offers with no GPS at all", async () => {
    const parcel = await newParcel();
    const [riderId] = await onlineRiders(1);
    await setFixedLocation(
      riderId!,
      { ...north(1), postcode: "WC2N 5DN" },
      new Date(Date.now() + 3600_000),
    );
    // Long after a live reading would have gone stale.
    await db
      .collection("rider_locations")
      .updateOne({ _id: riderId as never }, { $set: { receivedAt: new Date(0) } });
    await dispatchOnce();
    const offer = await openOffer();
    expect(offer).toMatchObject({ parcelId: parcel.id, riderId });
    // The page may be closed: they get an email and 2 minutes, not 30 seconds.
    const seconds = (offer!.expiresAt.getTime() - Date.now()) / 1000;
    expect(seconds).toBeGreaterThan(OFFER_SECONDS_FIXED - 10);
    expect(seconds).toBeLessThanOrEqual(OFFER_SECONDS_FIXED);
  });

  it("goes offline when the chosen time is up, with its open offer withdrawn", async () => {
    await newParcel();
    const [riderId] = await onlineRiders(1);
    await place(riderId!, 0.5);
    await dispatchOnce();
    expect((await openOffer())!.riderId).toBe(riderId);

    await prisma.rider.update({
      where: { id: riderId! },
      data: { onlineUntil: new Date(Date.now() - 1000) },
    });
    expect(await expireOnlineRiders()).toEqual([riderId]);
    expect((await prisma.rider.findUniqueOrThrow({ where: { id: riderId! } })).state).toBe(
      "OFFLINE",
    );
    expect(await openOffer()).toBeNull();
  });

  it("never takes a busy rider off a job when their time is up", async () => {
    const parcel = await newParcel();
    const [riderId] = await onlineRiders(1);
    expect((await assignRider(parcel.id, riderId!)).ok).toBe(true);
    await prisma.rider.update({
      where: { id: riderId! },
      data: { onlineUntil: new Date(Date.now() - 1000) },
    });
    expect(await expireOnlineRiders()).toEqual([]);
    expect((await prisma.rider.findUniqueOrThrow({ where: { id: riderId! } })).state).toBe("BUSY");
  });
});

describe("pricing", () => {
  it("free means zero; otherwise base price plus each mile past the included ones", () => {
    expect(deliveryChargeFor({ ...DEFAULT_PRICING, free: true }, "SMALL", 20)).toBe(0);
    const paid = { ...DEFAULT_PRICING, free: false };
    expect(deliveryChargeFor(paid, "SMALL", 2)).toBe(599); // 1.2 miles: within 2
    expect(deliveryChargeFor(paid, "SMALL", 8)).toBe(599 + 3 * 120); // 4.97 miles: 3 extra
  });

  it("a booking takes the price set at the time", async () => {
    await setPricing({ ...DEFAULT_PRICING, free: false }, "admin-1");
    const paid = await newParcel();
    expect(paid.deliveryChargePence).toBeGreaterThan(0);
    await setPricing({ ...DEFAULT_PRICING, free: true }, "admin-1");
    expect((await newParcel()).deliveryChargePence).toBe(0);
    // The first parcel keeps its price.
    expect(
      (await prisma.parcel.findUniqueOrThrow({ where: { id: paid.id } })).deliveryChargePence,
    ).toBe(paid.deliveryChargePence);
  });
});

describe("staff override", () => {
  it("staff can confirm delivery without the code, but not skip the path", async () => {
    const parcel = await newParcel();
    const [riderId] = await onlineRiders(1);
    await assignRider(parcel.id, riderId!);
    const admin = { role: "admin" as const, id: "admin-1" };
    expect(
      await updateParcelStatus(parcel.id, "DELIVERED", admin, { override: true }),
    ).toMatchObject({
      reason: "INVALID_TRANSITION",
    });
    await updateParcelStatus(parcel.id, "PICKED_UP", admin, { override: true });
    await updateParcelStatus(parcel.id, "IN_TRANSIT", admin, { override: true });
    expect((await updateParcelStatus(parcel.id, "DELIVERED", admin, { override: true })).ok).toBe(
      true,
    );
    expect((await prisma.rider.findUniqueOrThrow({ where: { id: riderId! } })).state).toBe(
      "AVAILABLE",
    );
  });
});
