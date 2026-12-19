/**
 * Auth rules shared by the API (which enforces them) and the web app (which
 * checks input early and shows the right hints). Change them here only.
 */

/** One-time codes sent by email: sign-up verification and password reset. */
export const OTP = {
  length: 6,
  /**
   * Capital letters and digits, without look-alikes (0/O, 1/I/L), so a code
   * read off a phone screen is never ambiguous. Every code has at least one
   * letter and one digit.
   */
  alphabet: "ABCDEFGHJKMNPQRSTUVWXYZ23456789",
  /** How long a code stays valid. */
  expiresInSeconds: 10 * 60,
  /** Wait between two codes to the same email. */
  resendCooldownSeconds: 60,
  /** Codes one email can be sent per hour, per purpose. */
  maxSendsPerHour: 5,
  /** Wrong guesses before a code is thrown away. */
  maxAttempts: 5,
} as const;

export type OtpPurpose = "email-verification" | "forget-password";

export const PASSWORD = {
  minLength: 8,
  maxLength: 128,
} as const;

/** Error codes the API adds on top of Better Auth's own. */
export const AUTH_ERROR = {
  OTP_COOLDOWN: "OTP_COOLDOWN",
  OTP_SEND_LIMIT: "OTP_SEND_LIMIT",
} as const;

const otpChars = new Set(OTP.alphabet);

/**
 * Tidies what a person typed or pasted into a code: upper-case, and only
 * characters a code can contain. "ab 3-k7q" becomes "AB3K7Q".
 */
export function normalizeOtp(input: string): string {
  return [...input.toUpperCase()].filter((char) => otpChars.has(char)).join("");
}

export function isCompleteOtp(code: string): boolean {
  return code.length === OTP.length && [...code].every((char) => otpChars.has(char));
}
