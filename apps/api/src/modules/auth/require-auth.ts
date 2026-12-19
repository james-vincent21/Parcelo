import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import type { UserRole } from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { auth, type Session } from "./auth";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Locals {
      /** Set by requireAuth: the signed-in user and their session. */
      session: Session;
    }
  }
}

/**
 * Lets a request through only with a valid session cookie, and puts the
 * session on `res.locals.session` for the route.
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) throw HttpError.unauthorized();
    res.locals.session = session;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Use after requireAuth: lets the request through only for the given roles.
 * Example: `router.get("/jobs", requireAuth, requireRole("rider"), handler)`.
 */
export function requireRole(...roles: UserRole[]): RequestHandler {
  return (_req, res, next) => {
    const role = (res.locals.session.user.role ?? "customer") as UserRole;
    next(roles.includes(role) ? undefined : HttpError.forbidden());
  };
}
