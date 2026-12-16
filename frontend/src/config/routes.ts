import type { Route } from "next";

/**
 * Every app route in one place. With `typedRoutes` on, a typo here is a
 * compile error, and renaming a route means changing one line.
 */
export const routes = {
  home: "/",
  login: "/login",
  register: "/register",
  /** Ship & Track: how sending and tracking work (marketing page). */
  shipTrack: "/ship-and-track",
  /** Tracking lookup: the tracking forms submit here as /track?code=…. */
  track: "/track",
  rates: "/rates",
  business: "/business",
  contact: "/contact",
} as const satisfies Record<string, Route>;
