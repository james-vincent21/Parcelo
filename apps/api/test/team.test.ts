import { ObjectId } from "mongodb";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeMongo } from "../src/lib/mongo";
import { closePostgres } from "../src/lib/prisma";
import { closeRedis } from "../src/lib/redis";
import { addAdmin, cancelInvite, removeAdmin, team } from "../src/modules/admin";
import { auth } from "../src/modules/auth";
import { goOnline } from "../src/modules/dispatch";
import { hasAdminInvite } from "../src/modules/users";
import { connectAll, db, newParcel, prisma, resetAll } from "./helpers";

/**
 * Staff managing staff: adding an admin by email (an existing account is
 * promoted, an unknown email invited), removing one, and the guard rails.
 * Tests run with ADMIN_EMAILS=boss@parcelo.test (vitest.config.ts).
 */
const users = () => db.collection("user");
const bossId = new ObjectId();
const customerId = new ObjectId();
const riderId = new ObjectId();
const boss = { id: bossId.toHexString(), name: "Bea Boss" };

beforeAll(connectAll);

beforeEach(async () => {
  await resetAll();
  await Promise.all([
    users().deleteMany({}),
    db.collection("admin_invites").deleteMany({}),
    db.collection("session").deleteMany({}),
  ]);
  await users().insertMany([
    { _id: bossId, name: "Bea Boss", email: "boss@parcelo.test", role: "admin" },
    { _id: customerId, name: "Cal Customer", email: "cal@shop.test", role: "customer" },
    {
      _id: riderId,
      name: "Rae Rider",
      email: "rae@rider.test",
      role: "rider",
      riderStatus: "approved",
    },
  ]);
});

afterAll(async () => {
  await users().deleteMany({});
  await db.collection("admin_invites").deleteMany({});
  await Promise.all([closePostgres(), closeMongo(), closeRedis()]);
});

const roleOf = async (id: ObjectId) => (await users().findOne({ _id: id }))?.role;

async function sessionsOf(userId: string) {
  const context = await auth.$context;
  return context.internalAdapter.listSessions(userId);
}

describe("adding an admin", () => {
  it("promotes an existing account at once and signs it out", async () => {
    const context = await auth.$context;
    await context.internalAdapter.createSession(customerId.toHexString());
    expect(await sessionsOf(customerId.toHexString())).toHaveLength(1);

    const added = await addAdmin(boss, "  CAL@shop.test ");
    expect(added).toEqual({ result: "promoted", email: "cal@shop.test" });
    expect(await roleOf(customerId)).toBe("admin");
    expect(await sessionsOf(customerId.toHexString())).toHaveLength(0);

    const { admins } = await team(boss.id);
    expect(admins.map((admin) => [admin.email, admin.fromConfig, admin.you])).toEqual([
      ["boss@parcelo.test", true, true],
      ["cal@shop.test", false, false],
    ]);
  });

  it("invites an email with no account yet", async () => {
    const added = await addAdmin(boss, "new@parcelo.test");
    expect(added.result).toBe("invited");
    expect(await hasAdminInvite("NEW@parcelo.test")).toBe(true);

    const { invites } = await team(boss.id);
    expect(invites).toMatchObject([{ email: "new@parcelo.test", invitedBy: "Bea Boss" }]);

    await cancelInvite("new@parcelo.test");
    expect(await hasAdminInvite("new@parcelo.test")).toBe(false);
    await expect(cancelInvite("new@parcelo.test")).rejects.toMatchObject({ status: 404 });
  });

  it("refuses a bad email, an admin, a banned account, and a rider on a job", async () => {
    await expect(addAdmin(boss, "not-an-email")).rejects.toMatchObject({ code: "INVALID_EMAIL" });
    await expect(addAdmin(boss, "boss@parcelo.test")).rejects.toMatchObject({
      code: "ALREADY_ADMIN",
    });

    await users().updateOne({ _id: customerId }, { $set: { banned: true } });
    await expect(addAdmin(boss, "cal@shop.test")).rejects.toMatchObject({ code: "USER_BANNED" });

    const rider = riderId.toHexString();
    await goOnline(rider, new Date(Date.now() + 8 * 3600_000));
    const parcel = await newParcel();
    await prisma.parcel.update({
      where: { id: parcel.id },
      data: { status: "ASSIGNED", riderId: rider, assignedAt: new Date() },
    });
    await expect(addAdmin(boss, "rae@rider.test")).rejects.toMatchObject({
      code: "RIDER_ON_JOB",
    });
    expect(await roleOf(riderId)).toBe("rider");
  });

  it("takes a free rider offline and makes them staff", async () => {
    await goOnline(riderId.toHexString(), new Date(Date.now() + 8 * 3600_000));
    expect((await addAdmin(boss, "rae@rider.test")).result).toBe("promoted");
    const user = await users().findOne({ _id: riderId });
    expect(user).toMatchObject({ role: "admin", riderStatus: null });
    const row = await prisma.rider.findUnique({ where: { id: riderId.toHexString() } });
    expect(row?.state).toBe("OFFLINE");
  });
});

describe("removing an admin", () => {
  it("makes them a customer and signs them out", async () => {
    await addAdmin(boss, "cal@shop.test");
    const context = await auth.$context;
    await context.internalAdapter.createSession(customerId.toHexString());

    await removeAdmin(boss, customerId.toHexString());
    expect(await roleOf(customerId)).toBe("customer");
    expect(await sessionsOf(customerId.toHexString())).toHaveLength(0);
  });

  it("can't remove yourself, an admin from the server config, or a non-admin", async () => {
    await addAdmin(boss, "cal@shop.test");
    const cal = { id: customerId.toHexString(), name: "Cal Customer" };
    await expect(removeAdmin(boss, boss.id)).rejects.toMatchObject({ code: "CANT_REMOVE_SELF" });
    await expect(removeAdmin(cal, boss.id)).rejects.toMatchObject({ code: "ADMIN_FROM_CONFIG" });
    await expect(removeAdmin(boss, riderId.toHexString())).rejects.toMatchObject({
      status: 404,
    });
    expect(await roleOf(bossId)).toBe("admin");
  });
});
