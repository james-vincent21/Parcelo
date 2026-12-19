import { Router, type Response } from "express";
import type { UserRole } from "@parcelo/shared";
import { requireAuth } from "../auth";
import {
  listThreads,
  openThread,
  reply,
  threadMessages,
  type SupportUser,
} from "./support.service";

/** /api/v1/support: the signed-in person's conversations with Parcelo (staff see all). */
export const supportRouter = Router();
supportRouter.use(requireAuth);

function viewer(res: Response): SupportUser {
  const { user } = res.locals.session;
  return {
    id: user.id,
    role: (user.role ?? "customer") as UserRole,
    name: user.name,
    email: user.email,
  };
}
const send = (res: Response, data: unknown, status = 200) =>
  res.status(status).set("Cache-Control", "private, no-store").json({ data });

supportRouter.get("/threads", async (_req, res) => send(res, await listThreads(viewer(res))));

supportRouter.post("/threads", async (req, res) =>
  send(res, await openThread(viewer(res), req.body?.subject, req.body?.body), 201),
);

supportRouter.get("/threads/:id/messages", async (req, res) =>
  send(res, await threadMessages(viewer(res), req.params.id as string)),
);

supportRouter.post("/threads/:id/messages", async (req, res) =>
  send(res, await reply(viewer(res), req.params.id as string, req.body?.body), 201),
);
