import type { LucideIcon } from "lucide-react";
import { BriefcaseBusiness, Calculator, Headset, Truck } from "lucide-react";
import type { Route } from "next";
import { routes } from "@/config/routes";

/**
 * Hero copy lives here, apart from the layout, so wording can change
 * (or be translated) without touching components.
 */
export const heroContent = {
  badge: "UK-Wide Delivery",
  titleLead: "Track your",
  titleAccent: "shipment",
  description:
    "Enter your tracking number to get real-time updates across the UK, anytime, anywhere.",
  tracking: {
    label: "Tracking number",
    placeholder: "Type your tracking number here",
    /** Narrow phones: the full placeholder doesn't fit the compact field. */
    placeholderShort: "Tracking number",
    submitLabel: "Track shipment",
  },
  advancedLink: { label: "Advanced Tracking", href: routes.track },
  courierAlt: "Parcelo courier smiling and carrying a Parcelo parcel",
  journey: {
    label: "Every parcel's journey",
    stages: ["Received", "In transit", "Delivered"],
  },
} as const;

/** Card colour theme; the class sets live in service-cards.tsx. */
export type CardTone = "royal" | "navy" | "red" | "grey";

export type ServiceCard = {
  icon: LucideIcon;
  title: string;
  description: string;
  href: Route;
  tone: CardTone;
  /** Highlighted card: wider, with the decorative UK outline. */
  featured?: boolean;
};

export const serviceCards: ServiceCard[] = [
  {
    icon: Calculator,
    title: "Rate Calculator",
    tone: "royal",
    description: "Get instant shipping rates",
    href: routes.rates,
  },
  {
    icon: Truck,
    title: "Send Shipment",
    tone: "navy",
    description: "Ship your parcel quickly and easily across the UK.",
    href: routes.register,
    featured: true,
  },
  {
    icon: BriefcaseBusiness,
    title: "Parcelo Business",
    tone: "red",
    description: "Grow your business with our logistics solutions",
    href: routes.business,
  },
  {
    icon: Headset,
    title: "Help & Support",
    tone: "grey",
    description: "We're here to help you",
    href: routes.contact,
  },
];
