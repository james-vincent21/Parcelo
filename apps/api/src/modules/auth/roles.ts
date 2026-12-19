import { APIError, getOAuthState } from "better-auth/api";
import { ROLE_ERROR, isSignupRole, type RiderStatus, type SignupRole } from "@parcelo/shared";

/**
 * Which kind of account someone picked on the sign-up page.
 *
 * The web app sends it as `accountType`: in the body for email sign-up, and
 * in `additionalData` for Google (so it survives the redirect and comes back
 * in the OAuth state).
 *
 * It only matters when an account is created. Logging in needs no choice:
 * the account's saved role decides where the person lands.
 *
 * `role` itself is not writable by clients (`input: false`), so nobody can
 * make themselves an admin; only "customer" and "rider" are accepted here.
 */
export const ACCOUNT_TYPE = "accountType";

type Body = Record<string, unknown> | undefined;

function invalidAccountType(): never {
  throw new APIError("BAD_REQUEST", {
    code: ROLE_ERROR.ROLE_NOT_ALLOWED,
    message: "Choose Customer or Rider.",
  });
}

/** The account type in a request body, checked. Undefined when not sent. */
function accountTypeIn(body: Body): SignupRole | undefined {
  const value = body?.[ACCOUNT_TYPE];
  if (value === undefined) return undefined;
  return isSignupRole(value) ? value : invalidAccountType();
}

/** The account type carried through a Google sign-in, if any. */
async function accountTypeInOAuthState(): Promise<SignupRole | undefined> {
  try {
    const value = (await getOAuthState())?.[ACCOUNT_TYPE];
    return isSignupRole(value) ? value : undefined;
  } catch {
    // Not inside an OAuth request.
    return undefined;
  }
}

/**
 * Before hook: rejects an account type other than customer / rider early,
 * with a clear message, on every endpoint that takes one.
 */
export function checkAccountType(path: string, body: Body): void {
  if (path === "/sign-up/email") {
    accountTypeIn(body);
  } else if (path === "/sign-in/social") {
    accountTypeIn(body?.additionalData as Body);
  }
}

/**
 * The role and rider status for a brand-new user, from what they picked.
 * Used by databaseHooks.user.create.before, for email and Google sign-ups.
 */
export async function roleForNewUser(
  body: Body,
): Promise<{ role: SignupRole; riderStatus: RiderStatus | null }> {
  const role = accountTypeIn(body) ?? (await accountTypeInOAuthState()) ?? "customer";
  // New riders wait for Parcelo to check them before they can take jobs.
  return { role, riderStatus: role === "rider" ? "pending" : null };
}
