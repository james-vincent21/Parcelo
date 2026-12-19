import "server-only";
import type { RiderSummary } from "@parcelo/shared";
import { apiGetAsVisitor } from "@/lib/server/api";

export type RiderLookup =
  { kind: "rider"; rider: RiderSummary } | { kind: "signed-out" } | { kind: "not-a-rider" };

/** The signed-in rider, or why there isn't one. */
export async function getRider(): Promise<RiderLookup> {
  const result = await apiGetAsVisitor<RiderSummary>("/api/v1/riders/me");
  if (result.ok) return { kind: "rider", rider: result.data };
  if (result.status === 401) return { kind: "signed-out" };
  if (result.status === 403) return { kind: "not-a-rider" };
  throw new Error(`Couldn't load the rider dashboard (API answered ${result.status}).`);
}
