import "server-only";
import { headers } from "next/headers";

/** The Express API, as seen from this server. */
const apiOrigin = process.env.API_ORIGIN ?? "http://127.0.0.1:4000";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number };

/**
 * Calls the API from a Server Component on behalf of the visitor, passing
 * their cookie header along unchanged. Never cached: the answer is per person.
 */
export async function apiGetAsVisitor<T>(path: string): Promise<ApiResult<T>> {
  return apiGetWithCookie<T>(path, (await headers()).get("cookie") ?? "");
}

/** The same, with the cookie header given (for route handlers). */
export async function apiGetWithCookie<T>(path: string, cookie: string): Promise<ApiResult<T>> {
  const response = await fetch(`${apiOrigin}${path}`, {
    headers: { cookie, accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) return { ok: false, status: response.status };
  const body = (await response.json()) as { data: T };
  return { ok: true, data: body.data };
}
