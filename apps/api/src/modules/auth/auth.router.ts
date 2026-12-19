import { Router } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth";

/**
 * Every Better Auth endpoint under /api/auth (sign-up, sign-in, Google,
 * codes, sessions). Mount it before express.json(): Better Auth reads the
 * raw request body itself.
 */
export const authRouter = Router();

authRouter.all("/api/auth/{*path}", toNodeHandler(auth));
