import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { clientIp } from "./middleware/client-ip";
import { errorHandler, notFound } from "./middleware/error-handler";
import { adminRouter } from "./modules/admin";
import { authRouter } from "./modules/auth";
import { healthRouter } from "./modules/health";
import { parcelsRouter, pricingRouter, trackRouter } from "./modules/parcels";
import { partnerRouter, startPartnerChatWebhooks } from "./modules/partner";
import { ridersRouter } from "./modules/riders";
import { supportRouter } from "./modules/support";
import { usersRouter } from "./modules/users";

/** Builds the Express app. server.ts starts it; tests can use it directly. */
export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  // Only proxies on this machine (nginx, the Next.js dev server) may set
  // X-Forwarded-For; see middleware/client-ip.ts.
  app.set("trust proxy", "loopback");

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = (req.headers["x-request-id"] as string | undefined) ?? randomUUID();
        res.setHeader("X-Request-Id", id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === "/health" },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  app.use(clientIp);

  app.use(healthRouter);

  // Better Auth parses its own bodies, so it goes before express.json().
  app.use(authRouter);

  app.use(express.json({ limit: "100kb" }));
  app.use("/api/v1/users", usersRouter);
  app.use("/api/v1/riders", ridersRouter);
  app.use("/api/v1/parcels", parcelsRouter);
  app.use("/api/v1/track", trackRouter);
  app.use("/api/v1/pricing", pricingRouter);
  app.use("/api/v1/support", supportRouter);
  app.use("/api/v1/admin", adminRouter);
  // Businesses' servers, with an API key staff gave them (see modules/partner).
  app.use("/api/partner/v1", partnerRouter);
  // Rider and staff chat messages on partner parcels go out as webhooks.
  startPartnerChatWebhooks();

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
