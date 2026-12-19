import type { Route } from "next";

/**
 * Every app route in one place. With `typedRoutes` on, a typo here is a
 * compile error, and renaming a route means changing one line.
 */
export const routes = {
  home: "/",
  login: "/login",
  register: "/register",
  /** Enter the code sent after sign-up: /verify-email?email=…. */
  verifyEmail: "/verify-email",
  /** Reset a password with an emailed code. */
  forgotPassword: "/forgot-password",
  /** The signed-in person's account. */
  profile: "/profile",
  /**
   * After Google sign-in or email verification: sends the person on to
   * ?next=, or to their role's home (route handler, no page).
   */
  authContinue: "/auth/continue",
  /** The signed-in rider's dashboard (riders only). */
  rider: "/rider",
  /** Parcelo staff: riders, parcels, users, pricing, support (admins only). */
  admin: "/admin",
  /**
   * Ship & Track: book and track parcels (customers), "My deliveries"
   * (riders), or how it works (visitors). ?code= opens one parcel.
   */
  shipTrack: "/ship-and-track",
  /** Tracking lookup: the tracking forms submit here as /track?code=…. */
  track: "/track",
  rates: "/rates",
  business: "/business",
  contact: "/contact",
  /** Public Partner API reference for developers (access is given by Parcelo staff). */
  developers: "/developers",
} as const satisfies Record<string, Route>;

/**
 * Pages not built yet: their links stay, marked "Soon", and the page says
 * "coming soon". Remove a path here when its page goes live.
 */
const COMING_SOON: ReadonlySet<string> = new Set([routes.rates, routes.business, routes.contact]);

export const isComingSoon = (href: string) => COMING_SOON.has(href);
