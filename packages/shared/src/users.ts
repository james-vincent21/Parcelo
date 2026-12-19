import type { RiderStatus, UserRole } from "./roles";

/** Ways a person can sign in to their account. */
export type SignInMethod = "password" | "google";

/** GET /api/v1/users/me: the signed-in person's profile. */
export type Profile = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  /** Profile photo URL (from Google), or null. */
  image: string | null;
  phone: string | null;
  role: UserRole;
  /** Riders only: where their approval stands. Null for everyone else. */
  riderStatus: RiderStatus | null;
  /** ISO date-time the account was created. */
  memberSince: string;
  signInMethods: SignInMethod[];
};
