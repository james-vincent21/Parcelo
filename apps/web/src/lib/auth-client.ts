import { createAuthClient } from "better-auth/react";
import { emailOTPClient, inferAdditionalFields } from "better-auth/client/plugins";
import { env } from "@/config/env";

/**
 * Browser client for the Parcelo API's auth endpoints (/api/auth/*).
 *
 * Requests go to this site's own origin and Next.js forwards them to the
 * Express API (see next.config.ts), so the session cookie is first-party.
 */
export const authClient = createAuthClient({
  baseURL: typeof window === "undefined" ? env.siteUrl : window.location.origin,
  plugins: [
    emailOTPClient(),
    inferAdditionalFields({
      user: {
        phone: { type: "string", required: false },
        role: { type: "string", required: false, input: false },
      },
    }),
  ],
});

export const { useSession, signOut } = authClient;
