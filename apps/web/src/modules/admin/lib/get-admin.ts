import "server-only";
import type { Profile } from "@parcelo/shared";
import { apiGetAsVisitor } from "@/lib/server/api";

export type AdminLookup =
  { kind: "admin"; me: Profile } | { kind: "signed-out" } | { kind: "not-admin" };

/** The signed-in staff member, or why there isn't one. The API checks the role again on every call. */
export async function getAdmin(): Promise<AdminLookup> {
  const result = await apiGetAsVisitor<Profile>("/api/v1/users/me");
  if (result.ok)
    return result.data.role === "admin"
      ? { kind: "admin", me: result.data }
      : { kind: "not-admin" };
  if (result.status === 401) return { kind: "signed-out" };
  throw new Error(`Couldn't load the admin panel (API answered ${result.status}).`);
}
