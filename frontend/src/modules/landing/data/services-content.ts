import type { Route } from "next";
import { routes } from "@/config/routes";

/** Copy for the "Delivery made simple" section below the hero. */

export const servicesContent = {
  title: "Your Delivery made simple",
  learnMore: "Learn more",
} as const;

export interface ServiceFeature {
  /** Circular illustration in /public/services. */
  image: string;
  imageAlt: string;
  title: string;
  description: string;
}

export const serviceFeatures: readonly ServiceFeature[] = [
  {
    image: "/services/standard.png",
    imageAlt: "A courier on a scooter with a delivery box",
    title: "Standard delivery",
    description:
      "Affordable, daily shipping tailored for startups and new businesses. Send your packages locally with reliable doorstep delivery and real-time tracking, without requiring minimum order volumes.",
  },
  {
    image: "/services/fast.png",
    imageAlt: "A courier handing a parcel to a customer at her door",
    title: "Fast delivery",
    description:
      "Get urgent customer orders delivered on the same day or next day. Fast, point-to-point dispatch designed to help your MVP satisfy customers from day one.",
  },
  {
    image: "/services/easy.png",
    imageAlt: "A courier carrying boxes from a shop to a van",
    title: "Easy MVP shipping",
    description:
      "No complex contracts or heavy logistics setup needed. Simply book, hand over your packages, and let us handle your everyday customer fulfillment.",
  },
];

/** Each tier's accent colour; see --color-tier-* in globals.css. */
export type ServiceTier = "express" | "standard" | "onDemand";

export interface ServicePlan {
  tier: ServiceTier;
  name: string;
  description: string;
  href: Route;
}

export const servicePlans: readonly ServicePlan[] = [
  {
    tier: "express",
    name: "Express",
    description:
      "Express delivery when speed matters. Same-day local dispatch ensuring your customers get their orders quickly and reliably without hassle.",
    href: routes.rates,
  },
  {
    tier: "standard",
    name: "Standard",
    description:
      "Everyday delivery built for new businesses. Cost-effective, reliable standard shipping to keep your MVP operational costs low while delighting customers.",
    href: routes.rates,
  },
  {
    tier: "onDemand",
    name: "On-Demand",
    description:
      "Flexible delivery on your own schedule. Book couriers as you need them without upfront commitments, perfect for testing and launching your MVP.",
    href: routes.rates,
  },
];
