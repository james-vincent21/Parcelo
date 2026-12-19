import { env } from "./env";

/** Brand-level settings. Change the name or tagline here, not in components. */
export const siteConfig = {
  name: "Parcelo",
  tagline: "UK-wide parcel delivery and tracking",
  /** Short line under the logo on the intro splash. */
  slogan: "Delivering across the UK",
  description:
    "Send parcels across the UK and follow every step in real time. The nearest available rider collects, and you can track your shipment anytime, anywhere.",
  url: env.siteUrl,
  locale: "en_GB",
} as const;
