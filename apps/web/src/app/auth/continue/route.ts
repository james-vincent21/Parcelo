import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { Profile } from "@parcelo/shared";
import { routes } from "@/config/routes";
import { roleHome } from "@/lib/roles";
import { apiGetWithCookie } from "@/lib/server/api";
import { safeNext } from "@/lib/safe-next";

/**
 * GET /auth/continue(?next=…): where Google sign-in and email verification
 * land. Looks up the signed-in account's role, then sends the person to
 * ?next= (this site only) or their role's home: riders to /rider, everyone
 * else to /profile. Not signed in: back to log in.
 */
export async function GET(request: NextRequest) {
  const profile = await apiGetWithCookie<Profile>(
    "/api/v1/users/me",
    request.headers.get("cookie") ?? "",
  );

  const target = request.nextUrl.clone();
  target.search = "";
  if (profile.ok) {
    const [pathname, query] = safeNext(
      request.nextUrl.searchParams.get("next"),
      roleHome(profile.data.role),
    ).split("?");
    target.pathname = pathname ?? routes.profile;
    if (query) target.search = query;
  } else {
    target.pathname = routes.login;
  }

  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
