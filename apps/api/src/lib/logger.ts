import { pino } from "pino";
import { env, isProduction } from "../config/env";

/**
 * One logger for the whole API. JSON lines in production (for log tools);
 * readable, coloured output in development. Secrets never reach the logs.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      'res.headers["set-cookie"]',
      "*.password",
      "*.otp",
    ],
    censor: "[redacted]",
  },
  ...(isProduction
    ? {}
    : {
        transport: { target: "pino-pretty", options: { colorize: true, ignore: "pid,hostname" } },
      }),
});
