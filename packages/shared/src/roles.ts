/** Every kind of account. Admins are made by Parcelo, never by signing up. */
export type UserRole = "customer" | "rider" | "admin";

/** The roles someone can choose when they sign up. */
export const SIGNUP_ROLES = ["customer", "rider"] as const;
export type SignupRole = (typeof SIGNUP_ROLES)[number];

export function isSignupRole(value: unknown): value is SignupRole {
  return typeof value === "string" && (SIGNUP_ROLES as readonly string[]).includes(value);
}

/**
 * Where a rider account stands. New riders start as "pending" until Parcelo
 * checks them; only "approved" riders can go online and take jobs.
 */
export type RiderStatus = "pending" | "approved" | "suspended";

/** GET /api/v1/riders/me */
export type RiderSummary = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  phone: string | null;
  emailVerified: boolean;
  status: RiderStatus;
  memberSince: string;
};

/** Error codes for role checks. */
export const ROLE_ERROR = {
  /** Sign-up asked for a role other than customer / rider. */
  ROLE_NOT_ALLOWED: "ROLE_NOT_ALLOWED",
} as const;
