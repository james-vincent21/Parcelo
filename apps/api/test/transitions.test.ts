import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeMongo } from "../src/lib/mongo";
import { closePostgres } from "../src/lib/prisma";
import { closeRedis } from "../src/lib/redis";
import {
  assignRider,
  createOffer,
  declineOffer,
  expireOffers,
  goOffline,
  saveLocation,
  updateParcelStatus,
} from "../src/modules/dispatch";
import { connectAll, db, newParcel, onlineRiders, prisma, resetAll } from "./helpers";

/**
 * Concurrency tests against the real Postgres: many calls at once with
 * Promise.all, then check that the database ended up in a valid state.
 */
beforeAll(connectAll);
beforeEach(resetAll);
afterAll(async () => {
  await Promise.all([closePostgres(), closeMongo(), closeRedis()]);
});

const customer = (id = "customer-1") => ({ role: "customer" as const, id });
const rider = (id: string) => ({ role: "rider" as const, id });

describe("assignRider", () => {
  it("10 riders, 1 parcel, all at once: exactly one gets it", async () => {
    const parcel = await newParcel();
    const riders = await onlineRiders(10);

    const results = await Promise.all(riders.map((id) => assignRider(parcel.id, id)));

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toHaveLength(9);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.reason === "PARCEL_TAKEN")).toBe(
      true,
    );

    const row = await prisma.parcel.findUniqueOrThrow({ where: { id: parcel.id } });
    expect(row.status).toBe("ASSIGNED");
    const busy = await prisma.rider.findMany({ where: { state: "BUSY" } });
    expect(busy).toHaveLength(1);
    expect(busy[0]!.id).toBe(row.riderId);
    expect(busy[0]!.currentParcelId).toBe(parcel.id);
  });

  it("1 rider, 5 parcels, all at once: the rider ends up on exactly one", async () => {
    const parcels = await Promise.all(Array.from({ length: 5 }, () => newParcel()));
    const [riderId] = await onlineRiders(1);

    const results = await Promise.all(parcels.map((p) => assignRider(p.id, riderId!)));

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const assigned = await prisma.parcel.findMany({ where: { riderId } });
    expect(assigned).toHaveLength(1);
    // The other four are still waiting, with no rider.
    expect(await prisma.parcel.count({ where: { status: "PENDING", riderId: null } })).toBe(4);
    const row = await prisma.rider.findUniqueOrThrow({ where: { id: riderId! } });
    expect(row.state).toBe("BUSY");
    expect(row.currentParcelId).toBe(assigned[0]!.id);
  });

  it("refuses an offline rider", async () => {
    const parcel = await newParcel();
    const [riderId] = await onlineRiders(1);
    await goOffline(riderId!);
    expect(await assignRider(parcel.id, riderId!)).toEqual({ ok: false, reason: "RIDER_BUSY" });
    expect((await prisma.parcel.findUniqueOrThrow({ where: { id: parcel.id } })).status).toBe(
      "PENDING",
    );
  });
});

describe("updateParcelStatus", () => {
  it("cancel and pick-up at the same moment: exactly one wins, state stays valid", async () => {
    for (let round = 0; round < 15; round++) {
      await resetAll();
      const parcel = await newParcel();
      const [riderId] = await onlineRiders(1);
      expect((await assignRider(parcel.id, riderId!)).ok).toBe(true);

      const [cancel, pickup] = await Promise.all([
        updateParcelStatus(parcel.id, "CANCELLED", customer()),
        updateParcelStatus(parcel.id, "PICKED_UP", rider(riderId!)),
      ]);

      expect([cancel.ok, pickup.ok].filter(Boolean)).toHaveLength(1);
      const row = await prisma.parcel.findUniqueOrThrow({ where: { id: parcel.id } });
      const r = await prisma.rider.findUniqueOrThrow({ where: { id: riderId! } });
      if (cancel.ok) {
        expect(row.status).toBe("CANCELLED");
        expect(pickup).toMatchObject({ ok: false, reason: "CONFLICT", current: "CANCELLED" });
        expect(r.state).toBe("AVAILABLE"); // freed in the same transaction
        expect(r.currentParcelId).toBeNull();
      } else {
        expect(row.status).toBe("PICKED_UP");
        expect(cancel).toMatchObject({ ok: false, reason: "CONFLICT", current: "PICKED_UP" });
        expect(r.state).toBe("BUSY");
      }
    }
  });

  it("assign and cancel racing many times: never a deadlock, never a half-done state", async () => {
    const rounds = 25;
    const parcels = await Promise.all(Array.from({ length: rounds }, () => newParcel()));
    const riders = await onlineRiders(rounds);

    // Each parcel gets an assign and a cancel at the same time, all 25 pairs at once.
    const results = await Promise.allSettled(
      parcels.flatMap((p, i) => [
        assignRider(p.id, riders[i]!),
        updateParcelStatus(p.id, "CANCELLED", customer()),
      ]),
    );

    const errors = results.filter((r) => r.status === "rejected");
    expect(errors.map((e) => String((e as PromiseRejectedResult).reason))).toEqual([]);

    // Every rider is BUSY exactly when an active parcel points at them.
    const active = await prisma.parcel.findMany({ where: { status: "ASSIGNED" } });
    const busy = await prisma.rider.findMany({ where: { state: "BUSY" } });
    expect(busy.map((r) => r.currentParcelId).sort()).toEqual(active.map((p) => p.id).sort());
    expect(await prisma.parcel.count({ where: { status: "PENDING" } })).toBe(0);
  });

  it("walks the path, and refuses skipped steps", async () => {
    const parcel = await newParcel();
    const [riderId] = await onlineRiders(1);
    await assignRider(parcel.id, riderId!);
    const r = rider(riderId!);

    expect(
      await updateParcelStatus(parcel.id, "DELIVERED", r, { otp: parcel.deliveryOtp! }),
    ).toMatchObject({
      ok: false,
      reason: "INVALID_TRANSITION",
    });
    expect((await updateParcelStatus(parcel.id, "PICKED_UP", r)).ok).toBe(true);
    expect(await updateParcelStatus(parcel.id, "PICKED_UP", r)).toMatchObject({
      ok: false,
      reason: "CONFLICT",
    });
    expect((await updateParcelStatus(parcel.id, "IN_TRANSIT", r)).ok).toBe(true);
    expect(await updateParcelStatus(parcel.id, "CANCELLED", customer())).toMatchObject({
      ok: false,
      reason: "CONFLICT",
      current: "IN_TRANSIT",
    });
  });

  it("delivering needs the right code, and confirmed cash on delivery", async () => {
    const parcel = await newParcel("customer-1", { codPence: 2500 });
    const [riderId] = await onlineRiders(1);
    await assignRider(parcel.id, riderId!);
    const r = rider(riderId!);
    await updateParcelStatus(parcel.id, "PICKED_UP", r);
    await updateParcelStatus(parcel.id, "IN_TRANSIT", r);

    const wrong = parcel.deliveryOtp === "0000" ? "1111" : "0000";
    expect(
      await updateParcelStatus(parcel.id, "DELIVERED", r, { otp: wrong, codCollected: true }),
    ).toMatchObject({
      reason: "WRONG_OTP",
    });
    expect(
      await updateParcelStatus(parcel.id, "DELIVERED", r, { otp: parcel.deliveryOtp! }),
    ).toMatchObject({
      reason: "COD_NOT_COLLECTED",
    });
    const done = await updateParcelStatus(parcel.id, "DELIVERED", r, {
      otp: parcel.deliveryOtp!,
      codCollected: true,
    });
    expect(done.ok).toBe(true);

    const row = await prisma.parcel.findUniqueOrThrow({ where: { id: parcel.id } });
    expect(row.status).toBe("DELIVERED");
    expect(row.codCollectedAt).not.toBeNull();
    const after = await prisma.rider.findUniqueOrThrow({ where: { id: riderId! } });
    expect(after.state).toBe("AVAILABLE");
    expect(after.currentParcelId).toBeNull();
  });

  it("locks the code after 5 wrong tries", async () => {
    const parcel = await newParcel();
    const [riderId] = await onlineRiders(1);
    await assignRider(parcel.id, riderId!);
    const r = rider(riderId!);
    await updateParcelStatus(parcel.id, "PICKED_UP", r);
    await updateParcelStatus(parcel.id, "IN_TRANSIT", r);
    const wrong = parcel.deliveryOtp === "0000" ? "1111" : "0000";
    for (let i = 0; i < 5; i++) await updateParcelStatus(parcel.id, "DELIVERED", r, { otp: wrong });
    expect(
      await updateParcelStatus(parcel.id, "DELIVERED", r, { otp: parcel.deliveryOtp! }),
    ).toMatchObject({
      reason: "OTP_LOCKED",
    });
  });

  it("only the parcel's own rider and customer can move it", async () => {
    const parcel = await newParcel();
    const [a, b] = await onlineRiders(2);
    await assignRider(parcel.id, a!);
    expect(await updateParcelStatus(parcel.id, "PICKED_UP", rider(b!))).toMatchObject({
      reason: "NOT_FOUND",
    });
    expect(
      await updateParcelStatus(parcel.id, "CANCELLED", customer("someone-else")),
    ).toMatchObject({
      reason: "NOT_FOUND",
    });
  });

  it("Postgres itself refuses an illegal jump, even from raw SQL", async () => {
    const parcel = await newParcel();
    await expect(
      prisma.$executeRaw`update parcelo.parcels set status = 'DELIVERED' where id = ${parcel.id}::uuid`,
    ).rejects.toThrow(/cannot go from PENDING to DELIVERED/);
  });
});

describe("offers", () => {
  it("two dispatchers offering one parcel at once: one offer opens", async () => {
    const parcel = await newParcel();
    const riders = await onlineRiders(5);
    const results = await Promise.all(
      riders.map((riderId) =>
        createOffer({ parcelId: parcel.id, riderId, distanceKm: 1, radiusKm: 3, score: 1 }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.parcelOffer.count({ where: { status: "PENDING" } })).toBe(1);
  });

  it("one rider is never offered two parcels at once", async () => {
    const parcels = await Promise.all(Array.from({ length: 5 }, () => newParcel()));
    const [riderId] = await onlineRiders(1);
    const results = await Promise.all(
      parcels.map((p) =>
        createOffer({ parcelId: p.id, riderId: riderId!, distanceKm: 1, radiusKm: 3, score: 1 }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("accepting an offer assigns; an expired offer can't be accepted", async () => {
    const parcel = await newParcel();
    const [a, b] = await onlineRiders(2);
    const offer = await createOffer({
      parcelId: parcel.id,
      riderId: a!,
      distanceKm: 1,
      radiusKm: 3,
      score: 1,
    });
    if (!offer.ok) throw new Error("offer failed");

    // Run the clock out, then expire it.
    await prisma.parcelOffer.update({
      where: { id: offer.offerId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await assignRider(parcel.id, a!, { offerId: offer.offerId })).toEqual({
      ok: false,
      reason: "OFFER_EXPIRED",
    });
    expect(await expireOffers()).toHaveLength(1);

    const second = await createOffer({
      parcelId: parcel.id,
      riderId: b!,
      distanceKm: 2,
      radiusKm: 3,
      score: 2,
    });
    if (!second.ok) throw new Error("second offer failed");
    expect(await assignRider(parcel.id, b!, { offerId: second.offerId })).toEqual({ ok: true });
    expect((await prisma.parcel.findUniqueOrThrow({ where: { id: parcel.id } })).riderId).toBe(b);
  });

  it("a declined offer can't then be accepted", async () => {
    const parcel = await newParcel();
    const [a] = await onlineRiders(1);
    const offer = await createOffer({
      parcelId: parcel.id,
      riderId: a!,
      distanceKm: 1,
      radiusKm: 3,
      score: 1,
    });
    if (!offer.ok) throw new Error("offer failed");
    expect((await declineOffer(a!, offer.offerId)).ok).toBe(true);
    expect(await assignRider(parcel.id, a!, { offerId: offer.offerId })).toEqual({
      ok: false,
      reason: "OFFER_EXPIRED",
    });
  });
});

describe("rider location", () => {
  it("a late, older reading doesn't overwrite a newer one", async () => {
    const now = Date.now();
    expect(
      await saveLocation("rider-1", {
        lat: 51.51,
        lng: -0.12,
        accuracyM: 5,
        recordedAt: new Date(now),
      }),
    ).toBe("saved");
    // An older reading arrives late.
    expect(
      await saveLocation("rider-1", {
        lat: 51.4,
        lng: -0.3,
        accuracyM: 5,
        recordedAt: new Date(now - 10_000),
      }),
    ).toBe("stale");
    const doc = await db.collection("rider_locations").findOne({ _id: "rider-1" as never });
    expect(doc?.location.coordinates).toEqual([-0.12, 51.51]);
    // A newer one still moves them.
    expect(
      await saveLocation("rider-1", {
        lat: 51.52,
        lng: -0.1,
        accuracyM: 5,
        recordedAt: new Date(now + 10_000),
      }),
    ).toBe("saved");
  });

  it("readings racing each other: the newest wins", async () => {
    const base = Date.now();
    const readings = Array.from({ length: 20 }, (_, i) => ({
      lat: 51.5 + i / 1000,
      lng: -0.1,
      accuracyM: 5,
      recordedAt: new Date(base + i * 1000),
    }));
    await Promise.all(readings.reverse().map((reading) => saveLocation("rider-2", reading)));
    const doc = await db.collection("rider_locations").findOne({ _id: "rider-2" as never });
    expect(doc?.location.coordinates[1]).toBeCloseTo(51.519);
  });
});
