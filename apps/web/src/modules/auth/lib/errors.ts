import { AUTH_ERROR, PASSWORD } from "@parcelo/shared";

/** The error shape Better Auth's client returns (plus our API's extras). */
export type AuthError = {
  code?: string;
  message?: string;
  status?: number;
  retryAfter?: number;
};

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match. Check them and try again.",
  USER_ALREADY_EXISTS: "An account with this email already exists. Log in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "An account with this email already exists. Log in instead.",
  INVALID_EMAIL: "That email address doesn't look right.",
  PASSWORD_TOO_SHORT: `Your password needs at least ${PASSWORD.minLength} characters.`,
  PASSWORD_TOO_LONG: `Your password can't be longer than ${PASSWORD.maxLength} characters.`,
  INVALID_OTP: "That code isn't right. Check the email and try again.",
  OTP_EXPIRED: "That code has expired. Ask for a new one.",
  TOO_MANY_ATTEMPTS: "Too many wrong codes. Ask for a new code.",
  PROVIDER_NOT_FOUND: "Google sign-in isn't switched on yet.",
  USER_NOT_FOUND: "We couldn't find an account with that email.",
  ROLE_NOT_ALLOWED: "Choose Customer or Rider to continue.",
  ACCOUNT_BANNED:
    "This account has been banned. Contact Parcelo support if you think this is a mistake.",
  account_banned:
    "This account has been banned. Contact Parcelo support if you think this is a mistake.",
  INVALID_PHONE: "Enter a valid phone number.",
};

/** Turns any auth error into one friendly sentence for a toast. */
export function authErrorMessage(error: AuthError | null | undefined): string {
  if (!error) return "Something went wrong. Please try again.";
  // Our own rate-limit errors already carry the exact wait in the message.
  if (error.code === AUTH_ERROR.OTP_COOLDOWN || error.code === AUTH_ERROR.OTP_SEND_LIMIT) {
    return error.message ?? "Please wait a little before asking for a new code.";
  }
  if (error.code && messages[error.code]) return messages[error.code];
  if (error.status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (!error.status)
    return "We can't reach Parcelo right now. Check your connection and try again.";
  return error.message || "Something went wrong. Please try again.";
}

export function isCooldownError(error: AuthError | null | undefined): error is AuthError {
  return error?.code === AUTH_ERROR.OTP_COOLDOWN;
}
