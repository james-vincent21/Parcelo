import type { Route } from "next";
import { routes } from "./routes";

export type NavItem = { label: string; href: Route };

/** Links in the public site header (desktop and mobile). */
export const marketingNav: NavItem[] = [
  { label: "Ship & Track", href: routes.shipTrack },
  { label: "Logistics Solutions", href: routes.business },
  { label: "Contact", href: routes.contact },
];

export type NavGroup = { title: string; items: NavItem[] };

/** Link columns in the site footer. */
export const footerNav: NavGroup[] = [
  {
    title: "Ship & Track",
    items: [
      { label: "How it works", href: routes.shipTrack },
      { label: "Track a parcel", href: routes.track },
      { label: "Rate calculator", href: routes.rates },
    ],
  },
  {
    title: "Business",
    items: [
      { label: "Logistics solutions", href: routes.business },
      { label: "Parcelo API", href: `${routes.home}#business-api` },
      { label: "Create a business account", href: routes.register },
    ],
  },
  {
    title: "Help",
    items: [
      { label: "Contact us", href: routes.contact },
      { label: "Log in", href: routes.login },
    ],
  },
];
