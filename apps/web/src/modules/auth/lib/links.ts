import type { Route } from "next";
import { routes } from "@/config/routes";
import { safeNext } from "@/lib/safe-next";

export { safeNext };

export function verifyEmailHref(email: string, options: { sent?: boolean; next?: Route } = {}) {
  const params = new URLSearchParams({ email });
  if (options.sent) params.set("sent", "1");
  if (options.next && options.next !== routes.profile) params.set("next", options.next);
  return `${routes.verifyEmail}?${params}` as Route;
}
