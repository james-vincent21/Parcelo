import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { normalizeOtp, type OtpPurpose } from "@parcelo/shared";
import { recordAuthEvent } from "./activity";
import { claimOtpSend } from "./otp";
import { checkAccountType } from "./roles";

type Body = Record<string, unknown> | undefined;

const emailOf = (body: Body) =>
  typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

/** Endpoints that send a code, and which kind of code each one sends. */
function purposeOfSend(path: string, body: Body): OtpPurpose | "sign-in" | null {
  if (path === "/email-otp/request-password-reset" || path === "/forget-password/email-otp") {
    return "forget-password";
  }
  if (path === "/email-otp/send-verification-otp") {
    const type = body?.type;
    if (type === "email-verification" || type === "forget-password") return type;
    return "sign-in";
  }
  return null;
}

/** Endpoints that check a code someone typed. */
const CHECKS_CODE = new Set([
  "/email-otp/verify-email",
  "/email-otp/reset-password",
  "/email-otp/check-verification-otp",
]);

/**
 * Runs before every auth endpoint:
 * - Sending a code: enforces the resend cooldown and hourly cap (Redis).
 * - Checking a code: tidies the typed code ("ab3k7q" → "AB3K7Q") so case
 *   and stray spaces never fail a correct code.
 * - Passwordless sign-in by code is turned off: Parcelo signs in with a
 *   password or Google, and codes are only for verifying and resetting.
 * - Sign-up (email or Google): the account type must be customer or rider.
 * - Sign-out: logged for the admin activity log.
 */
export const authBeforeHook = createAuthMiddleware(async (ctx) => {
  const body = ctx.body as Body;

  if (ctx.path === "/sign-out") {
    const session = await getSessionFromCtx(ctx).catch(() => null);
    if (session) {
      recordAuthEvent({
        type: "LOGOUT",
        userId: session.user.id,
        ip: session.session.ipAddress ?? null,
        userAgent: session.session.userAgent ?? null,
      });
    }
    return;
  }

  // Phone numbers are shown to customers and riders: keep them tidy.
  if (ctx.path === "/update-user" && body && "phone" in body) {
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    if (phone && !/^\+?[0-9][0-9 ()-]{6,19}$/.test(phone)) {
      throw new APIError("BAD_REQUEST", {
        message: "Enter a valid phone number.",
        code: "INVALID_PHONE",
      });
    }
  }

  if (ctx.path === "/sign-in/email-otp") {
    throw new APIError("NOT_FOUND", { message: "Sign-in by code isn't available." });
  }

  checkAccountType(ctx.path, body);

  const purpose = purposeOfSend(ctx.path, body);
  if (purpose === "sign-in") {
    throw new APIError("BAD_REQUEST", { message: "Unsupported code type." });
  }
  if (purpose) {
    const email = emailOf(body);
    if (email) await claimOtpSend(email, purpose);
    return;
  }

  if (CHECKS_CODE.has(ctx.path) && typeof body?.otp === "string") {
    return { context: { body: { ...body, otp: normalizeOtp(body.otp) } } };
  }
});
