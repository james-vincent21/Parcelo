import type { Route } from "next";
import { isSignupRole, type SignupRole, type UserRole } from "@parcelo/shared";
import { routes } from "@/config/routes";

export const roleLabel: Record<UserRole, string> = {
  customer: "Customer",
  rider: "Rider",
  admin: "Admin",
};

/** Where each kind of account lands after logging in. */
export function roleHome(role: string | null | undefined): Route {
  if (role === "rider") return routes.rider;
  if (role === "admin") return routes.admin;
  return routes.profile;
}

/** The header's main links, by who is signed in. */
export function navForRole<T extends { label: string; href: Route }>(
  items: T[],
  role: string | null | undefined,
): T[] {
  const relabelled = items.map((item) =>
    item.href === routes.shipTrack && role === "rider" ? { ...item, label: "My deliveries" } : item,
  );
  return role === "admin"
    ? [{ ...items[0]!, label: "Admin", href: routes.admin }, ...relabelled]
    : relabelled;
}

/** The account type in a URL (?as=rider), defaulting to customer. */
export function roleFromParam(value: string | null | undefined): SignupRole {
  return isSignupRole(value) ? value : "customer";
}
