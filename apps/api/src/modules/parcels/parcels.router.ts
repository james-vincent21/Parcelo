import { Router, type Request, type Response } from "express";
import { PARCEL_TYPES, type ParcelType, type UserRole } from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { incrementWithTtl } from "../../lib/redis";
import { requireAuth, requireRole } from "../auth";
import { listMessages, markChatRead, sendMessage, unreadChats, type ChatUser } from "../chat";
import {
  cancelParcel,
  createParcel,
  createParcelSchema,
  getParcel,
  listParcels,
  parcelStats,
  publicTracking,
  quoteParcel,
} from "./parcels.service";
import { getPricing } from "../pricing";
import type { Viewer } from "./view";

function viewer(res: Response): Viewer & ChatUser {
  const { user } = res.locals.session;
  return { id: user.id, role: (user.role ?? "customer") as UserRole, name: user.name };
}

const noStore = (res: Response) => res.set("Cache-Control", "private, no-store");

/** /api/v1/parcels: for signed-in customers, riders (their jobs) and staff. */
export const parcelsRouter = Router();
parcelsRouter.use(requireAuth);

/** POST /: book a parcel (customers). */
parcelsRouter.post("/", requireRole("customer"), async (req, res) => {
  const parsed = createParcelSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(
      400,
      "INVALID_PARCEL",
      issue ? `${issue.path.join(".")}: ${issue.message}` : "Check the form.",
    );
  }
  const parcel = await createParcel(viewer(res).id, parsed.data);
  noStore(res).status(201).json({ data: parcel });
});

/** POST /quote { pickupPostcode, dropPostcode, parcelType }: the charge before booking. */
parcelsRouter.post("/quote", async (req, res) => {
  const { pickupPostcode, dropPostcode, parcelType } = req.body ?? {};
  if (typeof pickupPostcode !== "string" || typeof dropPostcode !== "string") {
    throw new HttpError(400, "INVALID_QUOTE", "Enter both postcodes.");
  }
  const type: ParcelType = PARCEL_TYPES.includes(parcelType) ? parcelType : "SMALL";
  noStore(res).json({ data: await quoteParcel(pickupPostcode, dropPostcode, type) });
});

/** GET /?status=active|done: a customer's parcels, a rider's jobs, or all (staff). */
parcelsRouter.get("/", async (req, res) => {
  const status =
    req.query.status === "active" || req.query.status === "done" ? req.query.status : undefined;
  const limit = Number(req.query.limit) || undefined;
  noStore(res).json({ data: await listParcels(viewer(res), { status, limit }) });
});

/** GET /stats: counts for the profile page. */
parcelsRouter.get("/stats", async (_req, res) => {
  noStore(res).json({ data: await parcelStats(viewer(res)) });
});

parcelsRouter.get("/:id", async (req, res) => {
  noStore(res).json({ data: await getParcel(viewer(res), req.params.id as string) });
});

/** POST /:id/cancel: the customer (or staff), until the rider collects it. */
parcelsRouter.post("/:id/cancel", requireRole("customer", "admin"), async (req, res) => {
  const me = viewer(res);
  const reason =
    typeof req.body?.reason === "string"
      ? req.body.reason.trim().slice(0, 200) || undefined
      : undefined;
  const parcel = await cancelParcel(
    { role: me.role === "admin" ? "admin" : "customer", id: me.id },
    req.params.id as string,
    reason,
  );
  noStore(res).json({ data: parcel });
});

/** Unread chat messages per parcel: { [parcelId]: count }, for badges. */
parcelsRouter.get("/chat/unread", async (_req, res) => {
  noStore(res).json({ data: await unreadChats(viewer(res)) });
});

/** Chat with the rider (or customer) about this parcel. */
parcelsRouter.get("/:id/messages", async (req, res) => {
  noStore(res).json({ data: await listMessages(viewer(res), req.params.id as string) });
});

parcelsRouter.post("/:id/messages/read", async (req, res) => {
  await markChatRead(viewer(res), req.params.id as string);
  noStore(res).json({ data: { ok: true } });
});

parcelsRouter.post("/:id/messages", async (req: Request, res) => {
  const message = await sendMessage(viewer(res), req.params.id as string, req.body?.body);
  noStore(res).status(201).json({ data: message });
});

/** /api/v1/pricing: today's prices, public (the booking form and rates page). */
export const pricingRouter = Router();

pricingRouter.get("/", async (_req, res) => {
  res.set("Cache-Control", "public, max-age=30").json({ data: await getPricing() });
});

/** /api/v1/track/:code: public, for anyone with the tracking code. */
export const trackRouter = Router();

trackRouter.get("/:code", async (req, res) => {
  // Codes are random, but don't let anyone walk through them.
  if ((await incrementWithTtl(`track-rate:${req.ip ?? "unknown"}`, 60)) > 30) {
    throw new HttpError(429, "TOO_MANY_REQUESTS", "Too many lookups. Try again in a minute.");
  }
  res
    .set("Cache-Control", "no-store")
    .json({ data: await publicTracking(req.params.code as string) });
});
