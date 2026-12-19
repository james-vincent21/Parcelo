import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { Profile } from "@parcelo/shared";
import { env } from "@/config/env";
import { routes } from "@/config/routes";
import { roleHome } from "@/lib/roles";
import { apiGetWithCookie } from "@/lib/server/api";
import { safeNext } from "@/lib/safe-next";

/**
 * GET /auth/continue(?next=…): where Google sign-in and email verification
 * land. Looks up the signed-in account's role, then sends the person to
 * ?next= (this site only) or their role's home: riders to /rider, everyone
 * else to /profile. Not signed in: back to log in.
 *
 * The redirect is built on NEXT_PUBLIC_SITE_URL, not the request's URL:
 * behind nginx, Next.js sees the address it listens on (127.0.0.1:3000), so
 * request.nextUrl would send people to https://localhost:3000.
 */
export async function GET(request: NextRequest) {
  const profile = await apiGetWithCookie<Profile>(
    "/api/v1/users/me",
    request.headers.get("cookie") ?? "",
  );

  const target = new URL(routes.login, env.siteUrl);
  if (profile.ok) {
    const [pathname, query] = safeNext(
      request.nextUrl.searchParams.get("next"),
      roleHome(profile.data.role),
    ).split("?");
    target.pathname = pathname ?? routes.profile;
    if (query) target.search = query;
  }

  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
