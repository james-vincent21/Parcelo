import "server-only";
import type { Profile } from "@parcelo/shared";
import { apiGetAsVisitor } from "@/lib/server/api";

/** Who is looking at Ship & Track: a signed-in person, or a visitor (null). */
export async function getViewer(): Promise<Profile | null> {
  const result = await apiGetAsVisitor<Profile>("/api/v1/users/me");
  if (result.ok) return result.data;
  if (result.status === 401) return null;
  throw new Error(`Couldn't load Ship & Track (API answered ${result.status}).`);
}
