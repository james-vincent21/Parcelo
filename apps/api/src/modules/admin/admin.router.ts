import { Router, type Response } from "express";
import { PARCEL_STATUSES, type ParcelStatus, type UserRole } from "@parcelo/shared";
import { isProduction } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { requireAuth, requireRole } from "../auth";
import { dispatchAreaSchema, getDispatchArea, setDispatchArea } from "../dispatch";
import {
  checkWebhookUrl,
  createApiKey,
  listApiKeys,
  revokeApiKey,
  setApiKeyWebhook,
} from "../partner";
import { getPricing, pricingSchema, setPricing } from "../pricing";
import { listThreads, setThreadStatus, type SupportUser } from "../support";
import {
  assign,
  authEvents,
  ban,
  history,
  overview,
  parcels,
  riders,
  setParcelStatus,
  setStatus,
  settle,
  unban,
  users,
} from "./admin.service";
import { addAdmin, cancelInvite, removeAdmin, team } from "./team";

/** /api/v1/admin: Parcelo staff only. */
export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole("admin"));

const send = (res: Response, data: unknown) =>
  res.set("Cache-Control", "private, no-store").json({ data });
const adminId = (res: Response) => res.locals.session.user.id;
const staff = (res: Response): SupportUser => {
  const { user } = res.locals.session;
  return {
    id: user.id,
    role: (user.role ?? "admin") as UserRole,
    name: user.name,
    email: user.email,
  };
};
const text = (value: unknown, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) || undefined : undefined;

adminRouter.get("/overview", async (_req, res) => send(res, await overview()));

/* Riders */

adminRouter.get("/riders", async (_req, res) => send(res, await riders()));

adminRouter.post("/riders/:id/status", async (req, res) => {
  const status = req.body?.status;
  if (status !== "approved" && status !== "pending" && status !== "suspended") {
    throw new HttpError(400, "INVALID_STATUS", "Status must be approved, pending or suspended.");
  }
  await setStatus(req.params.id as string, status);
  send(res, { ok: true });
});

adminRouter.post("/riders/:id/settle-cod", async (req, res) =>
  send(res, await settle(req.params.id as string)),
);

/* Users and sign-ins */

adminRouter.get("/users", async (req, res) =>
  send(res, await users({ role: text(req.query.role, 20), q: text(req.query.q, 80) })),
);

adminRouter.post("/users/:id/ban", async (req, res) => {
  await ban(adminId(res), req.params.id as string, text(req.body?.reason) ?? null);
  send(res, { ok: true });
});

adminRouter.post("/users/:id/unban", async (req, res) => {
  await unban(req.params.id as string);
  send(res, { ok: true });
});

adminRouter.get("/auth-events", async (req, res) =>
  send(
    res,
    await authEvents({
      userId: text(req.query.userId, 40),
      limit: Number(req.query.limit) || undefined,
    }),
  ),
);

/* Parcels */

adminRouter.get("/parcels", async (req, res) => {
  const status = PARCEL_STATUSES.includes(req.query.status as ParcelStatus)
    ? (req.query.status as ParcelStatus)
    : undefined;
  send(
    res,
    await parcels({
      status,
      q: text(req.query.q, 40),
      limit: Number(req.query.limit) || undefined,
    }),
  );
});

adminRouter.get("/parcels/:id/history", async (req, res) =>
  send(res, await history(req.params.id as string)),
);

adminRouter.post("/parcels/:id/assign", async (req, res) => {
  const riderId = req.body?.riderId;
  if (typeof riderId !== "string" || !riderId)
    throw new HttpError(400, "INVALID_RIDER", "Choose a rider.");
  await assign(adminId(res), req.params.id as string, riderId);
  send(res, { ok: true });
});

/** POST /parcels/:id/status { to: PICKED_UP | IN_TRANSIT | DELIVERED | CANCELLED, note? } */
adminRouter.post("/parcels/:id/status", async (req, res) => {
  const to = req.body?.to;
  if (!["PICKED_UP", "IN_TRANSIT", "DELIVERED", "CANCELLED"].includes(to)) {
    throw new HttpError(400, "INVALID_STATUS", "Choose a status to move the parcel to.");
  }
  await setParcelStatus(adminId(res), req.params.id as string, to, text(req.body?.note));
  send(res, { ok: true });
});

/* Pricing */

adminRouter.get("/pricing", async (_req, res) => send(res, await getPricing()));

adminRouter.put("/pricing", async (req, res) => {
  const parsed = pricingSchema.safeParse(req.body);
  if (!parsed.success)
    throw new HttpError(400, "INVALID_PRICING", "Check the prices: whole pence, 0 or more.");
  send(res, await setPricing(parsed.data, adminId(res)));
});

/* Rider search area */

adminRouter.get("/dispatch-area", async (_req, res) => send(res, await getDispatchArea()));

adminRouter.put("/dispatch-area", async (req, res) => {
  const parsed = dispatchAreaSchema.safeParse(req.body);
  if (!parsed.success)
    throw new HttpError(400, "INVALID_AREA", "Choose a distance between 1 and 15 km.");
  send(res, await setDispatchArea(parsed.data, adminId(res)));
});

/* Support */

adminRouter.get("/support", async (req, res) => {
  const status =
    req.query.status === "open" || req.query.status === "closed" ? req.query.status : undefined;
  send(res, await listThreads(staff(res), status));
});

adminRouter.post("/support/:id/status", async (req, res) => {
  const status = req.body?.status;
  if (status !== "open" && status !== "closed")
    throw new HttpError(400, "INVALID_STATUS", "Open or closed.");
  await setThreadStatus(staff(res), req.params.id as string, status);
  send(res, { ok: true });
});

/* Partner API credentials: nobody has API access until staff make them some. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const keyId = (value: unknown) => {
  if (typeof value !== "string" || !UUID.test(value))
    throw HttpError.notFound("API credentials not found.");
  return value;
};

adminRouter.get("/api-keys", async (_req, res) => send(res, await listApiKeys()));

/**
 * POST { email, name, mode: "LIVE" | "TEST", webhookUrl? }: answers with the
 * Client ID and the Client Secret, the only time the secret is shown.
 */
adminRouter.post("/api-keys", async (req, res) => {
  const email = text(req.body?.email, 200);
  const name = text(req.body?.name, 60);
  if (!email || !name) {
    throw new HttpError(
      400,
      "INVALID_API_KEY",
      "Enter the account's email and a name for the key.",
    );
  }
  const mode = req.body?.mode;
  if (mode !== "LIVE" && mode !== "TEST") {
    throw new HttpError(400, "INVALID_API_KEY", "Choose live or test credentials.");
  }
  const webhookUrl = checkWebhookUrl(req.body?.webhookUrl, !isProduction);
  res.status(201);
  send(res, await createApiKey({ email, name, mode, webhookUrl }, adminId(res)));
});

/** PUT /:id/webhook { webhookUrl }: change or clear where status changes are sent. */
adminRouter.put("/api-keys/:id/webhook", async (req, res) => {
  const webhookUrl = checkWebhookUrl(req.body?.webhookUrl, !isProduction);
  send(res, await setApiKeyWebhook(keyId(req.params.id), webhookUrl));
});

adminRouter.post("/api-keys/:id/revoke", async (req, res) =>
  send(res, await revokeApiKey(keyId(req.params.id))),
);

/* Staff: who's an admin, and adding or removing them by email. */

adminRouter.get("/team", async (_req, res) => send(res, await team(adminId(res))));

/** POST { email }: an existing account becomes an admin; otherwise the email is invited. */
adminRouter.post("/team", async (req, res) => {
  const added = await addAdmin(staff(res), req.body?.email);
  res.status(201);
  send(res, added);
});

adminRouter.delete("/team/invites/:email", async (req, res) => {
  await cancelInvite(req.params.email as string);
  res.status(204).end();
});

adminRouter.delete("/team/:id", async (req, res) => {
  await removeAdmin(staff(res), req.params.id as string);
  res.status(204).end();
});
