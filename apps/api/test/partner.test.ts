import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { ObjectId } from "mongodb";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ApiMode, CreatedApiKey } from "@parcelo/shared";
import { createApp } from "../src/app";
import { closeMongo } from "../src/lib/mongo";
import { closePostgres } from "../src/lib/prisma";
import { closeRedis } from "../src/lib/redis";
import { dispatchOnce, saveLocation } from "../src/modules/dispatch";
import { listParcels } from "../src/modules/parcels";
import { createApiKey, revokeApiKey, signPayload } from "../src/modules/partner";
import { connectAll, db, INPUT, LONDON, onlineRiders, prisma, redis, resetAll } from "./helpers";

/**
 * The partner API over real HTTP: Client ID + Secret pairs only staff can
 * make, live and sandbox modes kept apart, bookings that happen once per
 * order number, and signed webhooks.
 */
let server: Server;
let base: string;

const users = () => db.collection("user");
const customerId = new ObjectId();
const otherCustomerId = new ObjectId();
const riderId = new ObjectId();

beforeAll(async () => {
  await connectAll();
  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/partner/v1`;
});

beforeEach(async () => {
  await resetAll();
  await users().deleteMany({});
  await users().insertMany([
    { _id: customerId, name: "Foodli Ltd", email: "ops@foodli.test", role: "customer" },
    { _id: otherCustomerId, name: "Other Shop", email: "hi@other.test", role: "customer" },
    { _id: riderId, name: "Rae Rider", email: "rae@rider.test", role: "rider" },
  ]);
  // The geocoder reads its cache first, so no test calls postcodes.io.
  for (const place of [LONDON.pickup, LONDON.drop]) {
    await redis.set(`geo:pc:${place.postcode}`, JSON.stringify(place));
  }
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await users().deleteMany({});
  await Promise.all([closePostgres(), closeMongo(), closeRedis()]);
});

const newKey = (
  email = "ops@foodli.test",
  mode: ApiMode = "LIVE",
  webhookUrl: string | null = null,
) => createApiKey({ email, name: "Foodli", mode, webhookUrl }, "admin-1");

type Creds = Pick<CreatedApiKey, "clientId" | "clientSecret"> | null;

async function call(path: string, creds: Creds, init: { method?: string; body?: unknown } = {}) {
  const response = await fetch(base + path, {
    method: init.method ?? "GET",
    headers: {
      ...(creds && { "x-client-id": creds.clientId, "x-client-secret": creds.clientSecret }),
      ...(init.body !== undefined && { "content-type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  // Test-only: the answer's shape is what's being checked.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: response.status, json: (await response.json()) as Record<string, any> };
}

const order = (externalRef?: string) => ({ ...INPUT, ...(externalRef && { externalRef }) });

describe("credentials", () => {
  it("nobody gets in without a Client ID and Secret staff made", async () => {
    expect((await call("/me", null)).status).toBe(401);
    const made = await newKey();
    const wrong = {
      clientId: made.clientId,
      clientSecret: `${made.clientSecret[0] === "x" ? "y" : "x"}${made.clientSecret.slice(1)}`,
    };
    expect((await call("/me", wrong)).json.error.code).toBe("CREDENTIALS_INVALID");
    const unknown = { clientId: "pc_live_AAAAAAAAAAAAAAAAAAAA", clientSecret: made.clientSecret };
    expect((await call("/me", unknown)).status).toBe(401);
  });

  it("are only for customer accounts that exist", async () => {
    await expect(newKey("nobody@nowhere.test")).rejects.toMatchObject({ code: "USER_NOT_FOUND" });
    await expect(newKey("rae@rider.test")).rejects.toMatchObject({ code: "NOT_A_CUSTOMER" });
  });

  it("keep only a hash of the secret, and work until revoked", async () => {
    const made = await newKey();
    expect(made.clientId).toMatch(/^pc_live_[A-Za-z0-9]{20}$/);
    expect(made.clientSecret).toMatch(/^pcs_live_[A-Za-z0-9]{40}$/);
    expect(made.secretLast4).toBe(made.clientSecret.slice(-4));
    const row = await prisma.apiKey.findUniqueOrThrow({ where: { id: made.id } });
    expect(JSON.stringify(row)).not.toContain(made.clientSecret);

    const me = await call("/me", made);
    expect(me.status).toBe(200);
    expect(me.json.data).toEqual({
      name: "Foodli",
      accountId: customerId.toHexString(),
      mode: "live",
    });

    await revokeApiKey(made.id);
    expect((await call("/me", made)).status).toBe(401);
  });

  it("also work as HTTP Basic auth", async () => {
    const made = await newKey("ops@foodli.test", "TEST");
    const basic = Buffer.from(`${made.clientId}:${made.clientSecret}`).toString("base64");
    const response = await fetch(`${base}/me`, { headers: { authorization: `Basic ${basic}` } });
    expect(response.status).toBe(200);
    expect(response.headers.get("parcelo-mode")).toBe("test");
  });

  it("stop working when staff ban the account", async () => {
    const made = await newKey();
    await users().updateOne({ _id: customerId }, { $set: { banned: true } });
    const me = await call("/me", made);
    expect(me.status).toBe(403);
    expect(me.json.error.code).toBe("API_ACCESS_SUSPENDED");
  });
});

describe("booking", () => {
  it("books a parcel for the account, with the partner's order number", async () => {
    const made = await newKey();
    const booked = await call("/parcels", made, { method: "POST", body: order("FD-1001") });
    expect(booked.status).toBe(201);
    const parcel = booked.json.data;
    expect(parcel.status).toBe("PENDING");
    expect(parcel.externalRef).toBe("FD-1001");
    expect(parcel.test).toBe(false);
    expect(parcel.deliveryOtp).toMatch(/^\d{4}$/);
    expect(parcel.trackingUrl).toContain(parcel.trackingCode);

    const row = await prisma.parcel.findUniqueOrThrow({ where: { id: parcel.id } });
    expect(row.customerId).toBe(customerId.toHexString());
    expect(row.apiKeyId).toBe(made.id);
  });

  it("books an order once, even when it's sent twice at the same moment", async () => {
    const made = await newKey();
    const results = await Promise.all(
      [1, 2, 3].map(() => call("/parcels", made, { method: "POST", body: order("FD-2002") })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 201]);
    expect(new Set(results.map((r) => r.json.data.id)).size).toBe(1);
    expect(await prisma.parcel.count()).toBe(1);

    const again = await call("/parcels", made, { method: "POST", body: order("FD-2002") });
    expect(again.status).toBe(200);
    expect(await prisma.parcel.count()).toBe(1);
  });

  it("refuses a bad body with the field that's wrong", async () => {
    const made = await newKey();
    const bad = await call("/parcels", made, {
      method: "POST",
      body: { ...order(), weightGrams: 999_999 },
    });
    expect(bad.status).toBe(400);
    expect(bad.json.error.message).toContain("weightGrams");
  });

  it("finds a parcel by tracking code or order number, and only the account's own", async () => {
    const made = await newKey();
    const other = await newKey("hi@other.test");
    const { json } = await call("/parcels", made, { method: "POST", body: order("FD-3003") });
    const code = json.data.trackingCode;

    expect((await call(`/parcels/${code}`, made)).json.data.id).toBe(json.data.id);
    expect((await call("/parcels/FD-3003", made)).json.data.id).toBe(json.data.id);
    expect((await call("/parcels", made)).json.data).toHaveLength(1);

    expect((await call(`/parcels/${code}`, other)).status).toBe(404);
    expect((await call("/parcels", other)).json.data).toHaveLength(0);
    expect((await call(`/parcels/${code}/cancel`, other, { method: "POST" })).status).toBe(404);
  });
});

describe("sandbox (test credentials)", () => {
  it("books parcels no rider is offered, that the site and live credentials never see", async () => {
    const live = await newKey("ops@foodli.test", "LIVE");
    const test = await newKey("ops@foodli.test", "TEST");
    for (const id of await onlineRiders(3)) {
      await saveLocation(id, { ...LONDON.pickup, accuracyM: 10, recordedAt: new Date() });
    }

    const booked = await call("/parcels", test, { method: "POST", body: order("FD-5005") });
    expect(booked.status).toBe(201);
    expect(booked.json.data.test).toBe(true);
    // The same order number in live mode is a different order.
    const real = await call("/parcels", live, { method: "POST", body: order("FD-5005") });
    expect(real.status).toBe(201);

    expect((await call("/parcels", test)).json.data.map((p: { test: boolean }) => p.test)).toEqual([
      true,
    ]);
    expect((await call("/parcels", live)).json.data).toHaveLength(1);
    expect((await call(`/parcels/${booked.json.data.trackingCode}`, live)).status).toBe(404);

    const site = await listParcels({ id: customerId.toHexString(), role: "customer" });
    expect(site.map((p) => p.id)).toEqual([real.json.data.id]);
    const staff = await listParcels({ id: "admin-1", role: "admin" });
    expect(staff.map((p) => p.id)).toEqual([real.json.data.id]);

    // Riders could be found for both pickups, but only the live parcel is offered.
    await dispatchOnce();
    const offers = await prisma.parcelOffer.findMany();
    expect(offers.map((offer) => offer.parcelId)).toEqual([real.json.data.id]);
  });

  it("simulates a rider, step by step or straight to a status", async () => {
    const test = await newKey("ops@foodli.test", "TEST");
    const { json } = await call("/parcels", test, { method: "POST", body: order("FD-6006") });
    const path = `/parcels/${json.data.trackingCode}/simulate`;

    const assigned = await call(path, test, { method: "POST" });
    expect(assigned.json.data.status).toBe("ASSIGNED");
    expect(assigned.json.data.rider.name).toBe("Test Rider");

    const delivered = await call(path, test, { method: "POST", body: { status: "DELIVERED" } });
    expect(delivered.json.data.status).toBe("DELIVERED");
    expect(delivered.json.data.deliveredAt).not.toBeNull();

    const again = await call(path, test, { method: "POST" });
    expect(again.status).toBe(409);
  });

  it("can't simulate a live parcel", async () => {
    const live = await newKey("ops@foodli.test", "LIVE");
    const { json } = await call("/parcels", live, { method: "POST", body: order("FD-7007") });
    const result = await call(`/parcels/${json.data.trackingCode}/simulate`, live, {
      method: "POST",
    });
    expect(result.status).toBe(403);
    expect(result.json.error.code).toBe("TEST_MODE_ONLY");
  });
});

describe("partner chat", () => {
  it("keeps reads inside the key's parcel ownership and mode", async () => {
    const foodli = await newKey();
    const other = await newKey("hi@other.test");
    const { json } = await call("/parcels", foodli, {
      method: "POST",
      body: order("FD-CHAT-1"),
    });
    const ref = json.data.trackingCode;
    expect((await call(`/parcels/${ref}/messages`, other)).status).toBe(404);
    expect((await call(`/parcels/${ref}/messages`, foodli)).json.data).toEqual([]);
  });

  it("rejects messages until a rider has an active job", async () => {
    const test = await newKey("ops@foodli.test", "TEST");
    const { json } = await call("/parcels", test, {
      method: "POST",
      body: order("FD-CHAT-CLOSED"),
    });
    const response = await call(`/parcels/${json.data.trackingCode}/messages`, test, {
      method: "POST",
      body: { body: "Where are you?", from: "customer", name: "Ayesha" },
    });
    expect(response.status).toBe(409);
    expect(response.json.error.code).toBe("CHAT_CLOSED");
  });

  it("limits messages to 30 per parcel per minute", async () => {
    const test = await newKey("ops@foodli.test", "TEST");
    const { json } = await call("/parcels", test, {
      method: "POST",
      body: order("FD-CHAT-RATE"),
    });
    const ref = json.data.trackingCode;
    await call(`/parcels/${ref}/simulate`, test, { method: "POST" });
    const send = () =>
      call(`/parcels/${ref}/messages`, test, {
        method: "POST",
        body: { body: "Thanks", from: "sender", name: "Nani's Kitchen" },
      });
    for (let i = 0; i < 30; i++) expect((await send()).status).toBe(201);
    const limited = await send();
    expect(limited.status).toBe(429);
    expect(limited.json.error.code).toBe("TOO_MANY_MESSAGES");
  });

  it("stores partner messages in chat and sends rider replies to the webhook", async () => {
    const hook = await (async () => {
      const received: { body: string }[] = [];
      const listener = createServer((req, res) => {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          received.push({ body });
          res.end("ok");
        });
      }).listen(0);
      await new Promise((resolve) => listener.once("listening", resolve));
      return {
        received,
        url: `http://127.0.0.1:${(listener.address() as AddressInfo).port}/parcelo`,
        close: () => new Promise((resolve) => listener.close(resolve)),
      };
    })();
    try {
      const test = await newKey("ops@foodli.test", "TEST", hook.url);
      const { json } = await call("/parcels", test, {
        method: "POST",
        body: order("FD-CHAT-HOOK"),
      });
      const ref = json.data.trackingCode;
      await call(`/parcels/${ref}/simulate`, test, { method: "POST" });
      const sent = await call(`/parcels/${ref}/messages`, test, {
        method: "POST",
        body: { body: "Please call on arrival", from: "sender", name: "Nani's Kitchen" },
      });
      expect(sent.status).toBe(201);
      expect(sent.json.data).toMatchObject({
        trackingCode: ref,
        externalRef: "FD-CHAT-HOOK",
        from: "sender",
        name: "Nani's Kitchen",
        body: "Please call on arrival",
      });
      expect(sent.json.data).not.toHaveProperty("senderId");

      await expect
        .poll(
          () =>
            hook.received.some(({ body }) => JSON.parse(body).type === "parcel.message_created"),
          { timeout: 5_000 },
        )
        .toBe(true);
      const event = JSON.parse(
        hook.received.find(({ body }) => JSON.parse(body).type === "parcel.message_created")!.body,
      );
      expect(event.type).toBe("parcel.message_created");
      expect(event.data.message).toMatchObject({
        trackingCode: ref,
        from: "rider",
        name: "Test Rider",
      });
      expect(event.data.parcel.test).toBe(true);
      const listed = await call(`/parcels/${ref}/messages`, test);
      expect(listed.json.data.map((message: { from: string }) => message.from)).toEqual([
        "sender",
        "rider",
      ]);
    } finally {
      await hook.close();
    }
  });
});

describe("webhooks", () => {
  async function hookServer() {
    const received: { headers: Record<string, unknown>; body: string }[] = [];
    const hook = createServer((req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        received.push({ headers: req.headers, body });
        res.end("ok");
      });
    }).listen(0);
    await new Promise((resolve) => hook.once("listening", resolve));
    const url = `http://127.0.0.1:${(hook.address() as AddressInfo).port}/parcelo`;
    return { received, url, close: () => new Promise((resolve) => hook.close(resolve)) };
  }

  it("sends a signed status change when the partner's parcel is cancelled", async () => {
    const hook = await hookServer();
    try {
      const made = await newKey("ops@foodli.test", "LIVE", hook.url);
      const { json } = await call("/parcels", made, { method: "POST", body: order("FD-4004") });
      const cancelled = await call(`/parcels/${json.data.trackingCode}/cancel`, made, {
        method: "POST",
        body: { reason: "Customer changed their mind" },
      });
      expect(cancelled.json.data.status).toBe("CANCELLED");

      await expect.poll(() => hook.received.length, { timeout: 5_000 }).toBe(1);
      const [{ headers, body }] = hook.received as [(typeof hook.received)[number]];
      const event = JSON.parse(body);
      expect(event.type).toBe("parcel.status_changed");
      expect(event.data.previousStatus).toBe("PENDING");
      expect(event.data.parcel.status).toBe("CANCELLED");
      expect(event.data.parcel.externalRef).toBe("FD-4004");

      const signature = String(headers["parcelo-signature"]);
      const t = Number(signature.match(/^t=(\d+),/)?.[1]);
      expect(signature).toBe(signPayload(made.webhookSecret, body, t));
    } finally {
      await hook.close();
    }
  });

  it("sends one webhook per simulated step, in order", async () => {
    const hook = await hookServer();
    try {
      const test = await newKey("ops@foodli.test", "TEST", hook.url);
      const { json } = await call("/parcels", test, { method: "POST", body: order("FD-8008") });
      await call(`/parcels/${json.data.trackingCode}/simulate`, test, {
        method: "POST",
        body: { status: "DELIVERED" },
      });
      await expect.poll(() => hook.received.length, { timeout: 5_000 }).toBe(4);
      const steps = hook.received.map((r) => JSON.parse(r.body).data.parcel.status);
      expect(steps).toEqual(["ASSIGNED", "PICKED_UP", "IN_TRANSIT", "DELIVERED"]);
      expect(JSON.parse(hook.received[0]!.body).data.parcel.test).toBe(true);
    } finally {
      await hook.close();
    }
  });
});
