import type { Route } from "next";
import { routes } from "@/config/routes";

/**
 * A ?next= value that's safe to redirect to: a path on this site only, never
 * another origin ("//evil.com", "https://…").
 */
export function safeNext(
  value: string | null | undefined,
  fallback: Route = routes.profile,
): Route {
  if (value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")) {
    return value as Route;
  }
  return fallback;
}
