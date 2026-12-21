import { Router, type Response } from "express";
import { PARCEL_TYPES, type ParcelType } from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { quoteParcel } from "../parcels";
import { listOwnMessages, postOwnMessage } from "./chat";
import { bookOnce, cancelOwn, getOwn, listOwn, simulate } from "./partner.service";
import { requireApiKey } from "./require-api-key";

/**
 * /api/partner/v1: the partner API, for servers of businesses staff gave a
 * Client ID and Secret to (Admin panel -> API). Server to server only: the key is a secret,
 * and browsers on other sites are refused by CORS anyway.
 * Reference: the /developers page (apps/web/src/modules/developers/content/partner-api.md).
 */
export const partnerRouter = Router();
partnerRouter.use(requireApiKey);

const send = (res: Response, data: unknown, status = 200) =>
  res.status(status).set("Cache-Control", "no-store").json({ data });

/** GET /me: which credentials and account these are, and their mode. A quick way to test them. */
partnerRouter.get("/me", (_req, res) => {
  const { keyName, userId, mode } = res.locals.partner;
  send(res, { name: keyName, accountId: userId, mode: mode === "LIVE" ? "live" : "test" });
});

/** POST /quote { pickupPostcode, dropPostcode, parcelType? }: price and distance. */
partnerRouter.post("/quote", async (req, res) => {
  const { pickupPostcode, dropPostcode, parcelType } = req.body ?? {};
  if (typeof pickupPostcode !== "string" || typeof dropPostcode !== "string") {
    throw new HttpError(400, "INVALID_QUOTE", "Send pickupPostcode and dropPostcode.");
  }
  const type: ParcelType = PARCEL_TYPES.includes(parcelType) ? parcelType : "SMALL";
  send(res, await quoteParcel(pickupPostcode, dropPostcode, type));
});

/** POST /parcels: book a delivery. 201 when booked, 200 when that externalRef was already booked. */
partnerRouter.post("/parcels", async (req, res) => {
  const { parcel, created } = await bookOnce(res.locals.partner, req.body);
  send(res, parcel, created ? 201 : 200);
});

/** GET /parcels?status=&limit=: the account's parcels, newest first. */
partnerRouter.get("/parcels", async (req, res) => {
  send(res, await listOwn(res.locals.partner, req.query));
});

/** GET /parcels/:ref: one parcel, by tracking code (PCL-…) or externalRef. */
partnerRouter.get("/parcels/:ref", async (req, res) => {
  send(res, await getOwn(res.locals.partner, req.params.ref as string));
});

/** POST /parcels/:ref/cancel { reason? }: until the rider collects it. */
partnerRouter.post("/parcels/:ref/cancel", async (req, res) => {
  send(res, await cancelOwn(res.locals.partner, req.params.ref as string, req.body?.reason));
});

/**
 * POST /parcels/:ref/simulate { status? }: test credentials only. Moves a
 * sandbox parcel to its next step (or on to `status`), sending a webhook
 * for each step, so partners can test without a rider.
 */
partnerRouter.post("/parcels/:ref/simulate", async (req, res) => {
  send(res, await simulate(res.locals.partner, req.params.ref as string, req.body?.status));
});

/** GET /parcels/:ref/messages?after=: the parcel's chat with its rider, oldest first. */
partnerRouter.get("/parcels/:ref/messages", async (req, res) => {
  send(res, await listOwnMessages(res.locals.partner, req.params.ref as string, req.query.after));
});

/**
 * POST /parcels/:ref/messages { body, from: "customer" | "sender", name }:
 * writes to the rider while they have the job.
 */
partnerRouter.post("/parcels/:ref/messages", async (req, res) => {
  send(res, await postOwnMessage(res.locals.partner, req.params.ref as string, req.body), 201);
});
