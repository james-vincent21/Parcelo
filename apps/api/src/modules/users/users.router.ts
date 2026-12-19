import { Router } from "express";
import { requireAuth } from "../auth";
import { getProfile } from "./users.service";

export const usersRouter = Router();

/** GET /api/v1/users/me: the signed-in person's profile. */
usersRouter.get("/me", requireAuth, async (req, res) => {
  const profile = await getProfile(res.locals.session, req.headers);
  res.set("Cache-Control", "private, no-store").json({ data: profile });
});
