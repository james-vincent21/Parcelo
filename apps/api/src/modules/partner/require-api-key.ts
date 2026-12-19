import type { RequestHandler } from "express";
import type { ApiMode } from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { logger } from "../../lib/logger";
import { prisma } from "../../lib/prisma";
import { incrementWithTtl } from "../../lib/redis";
import { isBanned } from "../auth";
import { findUser } from "../users";
import { findActiveKey } from "./keys";

/** Who is calling the partner API: the credentials, their mode, and the account they book for. */
export type PartnerCaller = { keyId: string; keyName: string; userId: string; mode: ApiMode };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Locals {
      /** Set by requireApiKey. */
      partner: PartnerCaller;
    }
  }
}

/** Requests a minute, per set of credentials. */
export const PARTNER_RATE_LIMIT = 120;
const LAST_USED_EVERY_MS = 60_000;

/**
 * The Client ID and Secret, from either:
 * - headers `X-Client-Id` and `X-Client-Secret`, or
 * - HTTP Basic auth: `Authorization: Basic base64(clientId:clientSecret)`.
 */
function credentialsFrom(
  authorization: string | undefined,
  id: string | undefined,
  secret: string | undefined,
): { clientId: string; clientSecret: string } | null {
  if (id && secret) return { clientId: id.trim(), clientSecret: secret.trim() };
  const basic = authorization?.match(/^Basic\s+([A-Za-z0-9+/=]+)$/i)?.[1];
  if (!basic) return null;
  const decoded = Buffer.from(basic, "base64").toString("utf8");
  const colon = decoded.indexOf(":");
  if (colon < 1) return null;
  return { clientId: decoded.slice(0, colon), clientSecret: decoded.slice(colon + 1) };
}

/**
 * Lets a request through only with working credentials whose account is
 * still a customer and not banned. Revoked credentials, or an account staff
 * banned, stop working on the next request.
 */
export const requireApiKey: RequestHandler = async (req, res, next) => {
  try {
    const credentials = credentialsFrom(
      req.headers.authorization,
      req.header("x-client-id"),
      req.header("x-client-secret"),
    );
    if (!credentials) {
      throw new HttpError(
        401,
        "CREDENTIALS_MISSING",
        "Send your Client ID and Client Secret in the X-Client-Id and X-Client-Secret headers.",
      );
    }
    const row = await findActiveKey(credentials.clientId, credentials.clientSecret);
    if (!row) {
      throw new HttpError(
        401,
        "CREDENTIALS_INVALID",
        "These API credentials aren't valid or were revoked.",
      );
    }

    const count = await incrementWithTtl(`partner-rate:${row.id}`, 60);
    res.setHeader("RateLimit-Limit", PARTNER_RATE_LIMIT);
    res.setHeader("RateLimit-Remaining", Math.max(0, PARTNER_RATE_LIMIT - count));
    if (count > PARTNER_RATE_LIMIT) {
      throw new HttpError(429, "TOO_MANY_REQUESTS", "Too many requests. Try again in a minute.");
    }

    const [owner, banned] = await Promise.all([findUser(row.userId), isBanned(row.userId)]);
    if (!owner || owner.role !== "customer" || banned) {
      throw new HttpError(403, "API_ACCESS_SUSPENDED", "API access for this account is suspended.");
    }

    if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > LAST_USED_EVERY_MS) {
      prisma.apiKey
        .update({ where: { id: row.id }, data: { lastUsedAt: new Date() } })
        .catch((error: unknown) => logger.warn({ err: error }, "Couldn't note API key use"));
    }

    res.setHeader("Parcelo-Mode", row.mode === "LIVE" ? "live" : "test");
    res.locals.partner = { keyId: row.id, keyName: row.name, userId: row.userId, mode: row.mode };
    next();
  } catch (error) {
    next(error);
  }
};
