import type { RequestHandler } from "express";

/** The header Better Auth reads the caller's IP from (rate limits, sessions). */
export const CLIENT_IP_HEADER = "x-parcelo-client-ip";

/**
 * Puts the real client IP in one header that only this server sets.
 *
 * Express works the IP out from X-Forwarded-For, trusting only proxies on this
 * machine (`trust proxy: loopback`): nginx in production, the Next.js dev
 * server in development. Whatever a client sends in this header is
 * overwritten, so it can't be used to dodge rate limits.
 */
export const clientIp: RequestHandler = (req, _res, next) => {
  if (req.ip) req.headers[CLIENT_IP_HEADER] = req.ip;
  else delete req.headers[CLIENT_IP_HEADER];
  next();
};
