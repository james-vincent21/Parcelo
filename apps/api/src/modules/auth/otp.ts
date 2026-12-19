import { createHash, randomInt } from "node:crypto";
import { APIError } from "better-auth/api";
import { AUTH_ERROR, OTP, type OtpPurpose } from "@parcelo/shared";
import { incrementWithTtl, redis } from "../../lib/redis";

const hasLetter = /[A-Z]/;
const hasDigit = /[0-9]/;

/**
 * A one-time code from the shared alphabet (capital letters and digits, no
 * look-alikes), drawn with a cryptographically secure generator.
 *
 * Every code mixes letters and numbers ("A7K3P9", never "KQWERT" or
 * "482937"): a code missing either is thrown away and drawn again, so the
 * codes that are kept stay evenly random.
 */
export function generateOtp(): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < OTP.length; i++) code += OTP.alphabet[randomInt(OTP.alphabet.length)];
    if (hasLetter.test(code) && hasDigit.test(code)) return code;
  }
}

/** Redis keys use a hash of the email, so addresses aren't stored in key names. */
function emailKey(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32);
}

const cooldownKey = (purpose: OtpPurpose, email: string) =>
  `otp:cooldown:${purpose}:${emailKey(email)}`;
const sendsKey = (purpose: OtpPurpose, email: string) => `otp:sends:${purpose}:${emailKey(email)}`;

function tooManyRequests(code: string, message: string, retryAfterSeconds: number) {
  return new APIError(
    "TOO_MANY_REQUESTS",
    { code, message, retryAfter: retryAfterSeconds },
    { "Retry-After": String(retryAfterSeconds) },
  );
}

/**
 * Claims the right to send a new code before one is made, or throws a 429:
 * - Cooldown: one code per email and purpose every `resendCooldownSeconds`.
 *   Claimed atomically (SET NX), so two quick clicks can't both send.
 * - Hourly cap: at most `maxSendsPerHour` codes per email and purpose.
 *
 * It runs for unknown emails too, so the answer never reveals whether an
 * account exists.
 */
export async function claimOtpSend(email: string, purpose: OtpPurpose): Promise<void> {
  const claimed = await redis.set(
    cooldownKey(purpose, email),
    "1",
    "EX",
    OTP.resendCooldownSeconds,
    "NX",
  );
  if (!claimed) {
    const wait = Math.max(1, await redis.ttl(cooldownKey(purpose, email)));
    throw tooManyRequests(
      AUTH_ERROR.OTP_COOLDOWN,
      `Please wait ${wait} seconds before asking for a new code.`,
      wait,
    );
  }

  const sends = await incrementWithTtl(sendsKey(purpose, email), 60 * 60);
  if (sends > OTP.maxSendsPerHour) {
    const wait = Math.max(60, await redis.ttl(sendsKey(purpose, email)));
    throw tooManyRequests(
      AUTH_ERROR.OTP_SEND_LIMIT,
      `Too many codes asked for. Try again in ${Math.ceil(wait / 60)} minutes.`,
      wait,
    );
  }
}

/**
 * Starts the cooldown for a code sent without a request for one (the code
 * sent automatically on sign-up), so "Resend" waits like any other send.
 */
export async function startOtpCooldown(email: string, purpose: OtpPurpose): Promise<void> {
  await redis.set(cooldownKey(purpose, email), "1", "EX", OTP.resendCooldownSeconds);
}
