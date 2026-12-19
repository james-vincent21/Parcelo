import type { IncomingHttpHeaders } from "node:http";
import { fromNodeHeaders } from "better-auth/node";
import type { Profile, RiderStatus, SignInMethod, UserRole } from "@parcelo/shared";
import { auth, type Session } from "../auth";

/** The signed-in person's profile, with the ways they can sign in. */
export async function getProfile(session: Session, headers: IncomingHttpHeaders): Promise<Profile> {
  const { user } = session;
  const accounts = await auth.api.listUserAccounts({ headers: fromNodeHeaders(headers) });

  const signInMethods = new Set<SignInMethod>();
  for (const account of accounts) {
    if (account.providerId === "credential") signInMethods.add("password");
    if (account.providerId === "google") signInMethods.add("google");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    image: user.image ?? null,
    phone: user.phone ?? null,
    role: (user.role ?? "customer") as UserRole,
    riderStatus: (user.riderStatus ?? null) as RiderStatus | null,
    memberSince: new Date(user.createdAt).toISOString(),
    signInMethods: [...signInMethods],
  };
}
