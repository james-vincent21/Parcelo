import type { LucideIcon } from "lucide-react";
import {
  Clock,
  CodeXml,
  MapPin,
  Percent,
  PoundSterling,
  Puzzle,
  Settings,
  ShoppingCart,
} from "lucide-react";
import { routes } from "@/config/routes";

/**
 * Copy for the "Parcelo for Business" section: businesses can connect the
 * Parcelo API to their own shop, website or app and automate delivery.
 */
export const apiContent = {
  badge: "Parcelo for Business",
  title: "Connect Parcelo API to your store & automate delivery",
  description:
    "Link your online shop, website, or app to book couriers, calculate shipping rates at checkout, and send tracking links to customers, all automatically.",
  /** The reference is public; Parcelo staff give each business its credentials. */
  primaryCta: { label: "Read the API docs", href: routes.developers },
  accessNote: "Access is by invitation: Parcelo gives each business its credentials.",
  secondaryCta: { label: "Talk to our business team", href: routes.contact },
} as const;

export interface ApiFeature {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const apiFeatures: readonly ApiFeature[] = [
  {
    icon: ShoppingCart,
    title: "Automatic order booking",
    description: "Orders from your store instantly book a courier, no manual typing needed.",
  },
  {
    icon: PoundSterling,
    title: "Live shipping rates at checkout",
    description: "Show customers exact delivery costs automatically at checkout.",
  },
  {
    icon: MapPin,
    title: "Instant tracking for customers",
    description: "Send real-time status updates and tracking links automatically.",
  },
  {
    icon: Puzzle,
    title: "Easy plug & play integration",
    description: "Works with Shopify, WooCommerce, custom websites, and apps.",
  },
];

/** The "How it works" illustration and the text laid over it. */
export const apiFlow = {
  title: "How it works for your business",
  image: {
    src: "/business/business-flow.png",
    // Stored at 2x for sharp retina screens; displayed at most ~42rem wide.
    width: 1380,
    height: 1024,
    alt: "An order placed in an online shop is booked with Parcelo automatically, picked up, and delivered by van to the customer's door, with live tracking on their phone. Works with Shopify, WooCommerce, WordPress, Magento and Wix.",
  },
  /**
   * The three steps, captioned where they sit in the illustration. left/top
   * are percentages of the image, measured from the design.
   */
  steps: [
    { label: "Customer orders online", left: 9.4, top: 44.7 },
    { label: "Parcelo auto-books pickup", left: 37.4, top: 61.7 },
    { label: "Fast delivery & tracking", left: 64.3, top: 87.9 },
  ],
  stats: [
    { icon: Percent, label: "Zero manual entry" },
    { icon: Settings, label: "99.9% automated" },
    { icon: Clock, label: "Save 15+ hours/week" },
  ],
  developers: { icon: CodeXml, label: "Custom API for developers" },
} as const;
