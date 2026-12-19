import { Router, type Response } from "express";
import { HttpError } from "../../lib/http-error";
import { requireAuth, requireRole } from "../auth";
import {
  acceptOffer,
  getLive,
  getRiderSummary,
  goOfflineFor,
  goOnlineFor,
  goOnlineSchema,
  jobStep,
  jobStepSchema,
  moveSpot,
  spotSchema,
  locationSchema,
  rejectOffer,
  updateLocation,
} from "./riders.service";

export const ridersRouter = Router();

// Everything here is for riders only.
ridersRouter.use(requireAuth, requireRole("rider"));

const me = (res: Response) => res.locals.session.user.id;
const send = (res: Response, data: unknown) =>
  res.set("Cache-Control", "private, no-store").json({ data });

function parse<T>(
  schema: {
    safeParse: (
      v: unknown,
    ) => { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
  },
  body: unknown,
): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    throw new HttpError(
      400,
      "INVALID_INPUT",
      parsed.error.issues[0]?.message ?? "Check your input.",
    );
  return parsed.data;
}

/** GET /me: the rider's summary (approval, phone). */
ridersRouter.get("/me", async (_req, res) => send(res, await getRiderSummary(res.locals.session)));

/** GET /me/live: online state, open offer, current job. */
ridersRouter.get("/me/live", async (_req, res) => send(res, await getLive(me(res))));

/** POST /me/online { mode: "fixed", postcode, hours } | { mode: "live", hours } */
ridersRouter.post("/me/online", async (req, res) =>
  send(res, await goOnlineFor(me(res), parse(goOnlineSchema, req.body))),
);
ridersRouter.post("/me/offline", async (_req, res) => send(res, await goOfflineFor(me(res))));

/** POST /me/spot { postcode }: move to another postcode, keeping the online end time. */
ridersRouter.post("/me/spot", async (req, res) =>
  send(res, await moveSpot(me(res), parse(spotSchema, req.body))),
);

/** POST /me/location: every few seconds while online. */
ridersRouter.post("/me/location", async (req, res) =>
  send(res, await updateLocation(me(res), parse(locationSchema, req.body))),
);

ridersRouter.post("/me/offers/:id/accept", async (req, res) =>
  send(res, await acceptOffer(me(res), req.params.id as string)),
);
ridersRouter.post("/me/offers/:id/decline", async (req, res) =>
  send(res, await rejectOffer(me(res), req.params.id as string)),
);

/** POST /me/jobs/:id/status { to, otp?, codCollected? } */
ridersRouter.post("/me/jobs/:id/status", async (req, res) =>
  send(res, await jobStep(me(res), req.params.id as string, parse(jobStepSchema, req.body))),
);
