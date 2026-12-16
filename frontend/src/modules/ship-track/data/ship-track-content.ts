import type { LucideIcon } from "lucide-react";
import {
  Activity,
  CircleCheckBig,
  ClipboardList,
  House,
  MessageCircle,
  PackageCheck,
  Phone,
  UserRoundCheck,
} from "lucide-react";
import type { Route } from "next";
import { routes } from "@/config/routes";

/**
 * Copy for Ship & Track: the home page highlight and the /ship-and-track page.
 * Tracking matches the MVP: status updates, the rider's name and phone, and
 * chat with the rider (no live map).
 */

export interface Step {
  icon: LucideIcon;
  title: string;
  description: string;
}

/** Sending a parcel, start to finish. */
export const shipSteps: readonly Step[] = [
  {
    icon: ClipboardList,
    title: "Book online",
    description:
      "Enter the pickup and drop-off addresses, your parcel's size, and pick a delivery option.",
  },
  {
    icon: UserRoundCheck,
    title: "Nearest rider assigned",
    description:
      "Your parcel is matched to the closest available rider, so there's no waiting on a depot.",
  },
  {
    icon: PackageCheck,
    title: "Collected from your door",
    description: "Your rider picks the parcel up and you get a tracking number straight away.",
  },
  {
    icon: House,
    title: "Delivered & confirmed",
    description: "It's handed over at the door, and both sides see it marked as delivered.",
  },
];

/** What a customer sees when they track a parcel. */
export const trackingFeatures: readonly Step[] = [
  {
    icon: Activity,
    title: "Live status updates",
    description: "Every change, from pickup to doorstep, shows up the moment it happens.",
  },
  {
    icon: Phone,
    title: "Your rider's name & phone",
    description: "Know exactly who is bringing your parcel, and call them if you need to.",
  },
  {
    icon: MessageCircle,
    title: "Chat with your rider",
    description: "Send directions or a safe-place note in the in-app chat.",
  },
  {
    icon: CircleCheckBig,
    title: "Delivery confirmation",
    description: "See the moment your parcel is delivered, with the time it was handed over.",
  },
];

/**
 * Tracking statuses, in order. `tone` is the dot colour used wherever a
 * status is shown.
 */
export const trackingStatuses = [
  {
    name: "Booked",
    tone: "bg-navy-300",
    description: "We've received your booking and are finding the nearest rider.",
  },
  {
    name: "Rider assigned",
    tone: "bg-navy-600",
    description: "A rider has accepted your parcel. Their name and phone appear in tracking.",
  },
  {
    name: "Picked up",
    tone: "bg-tier-on-demand",
    description: "Your rider has collected the parcel from the pickup address.",
  },
  {
    name: "In transit",
    tone: "bg-tier-standard",
    description: "Your parcel is on its way to the drop-off address.",
  },
  {
    name: "Delivered",
    tone: "bg-brand-600",
    description: "The parcel has been handed over. The delivery time is recorded.",
  },
] as const;

/** The example parcel in the tracking preview. */
export const trackingExample = {
  code: "PCL-7F3K92",
  /**
   * Index in trackingStatuses of the status shown when the preview stands
   * still (reduced motion). The animated preview plays through all of them.
   */
  currentStatus: 3,
  /** When each status happened. */
  times: ["10:02", "10:06", "10:24", "10:31", "11:05"],
  eta: "Today, 11:00–11:30 am",
  deliveredAt: "Today, 11:05 am",
  /** The rider's message arrives with this status. */
  messageAtStatus: 3,
  rider: { name: "James", initials: "J", role: "Your Parcelo rider" },
  message: "Hi! I'm about 10 minutes away 👋",
} as const;

/** Home page highlight section. */
export const shipTrackHighlight = {
  badge: "Ship & Track",
  title: "Send in minutes. Follow every step.",
  description:
    "Book a collection online and the nearest rider picks it up. Then track it to the door with live updates, your rider's details and in-app chat.",
  primaryCta: { label: "Explore Ship & Track", href: routes.shipTrack },
  secondaryCta: { label: "Track a parcel", href: routes.track },
} as const;

export interface Faq {
  question: string;
  answer: string;
  link?: { label: string; href: Route };
}

/** The /ship-and-track page. */
export const shipTrackPage = {
  hero: {
    badge: "Ship & Track",
    title: "Ship it today. Track it to the door.",
    description:
      "Book a collection in minutes and follow your parcel from pickup to doorstep, with live status updates, your rider's details and in-app chat.",
    highlights: ["UK-wide delivery", "Nearest rider assigned", "Live status updates"],
    tracking: {
      label: "Tracking number",
      placeholder: "Enter your tracking number",
      submitLabel: "Track",
    },
    /**
     * The delivery-route illustration behind the tracking card. Chips sit at
     * left/top percent of the image, measured from the design.
     */
    map: {
      src: "/ship-track/tracking-map.png",
      width: 1512,
      height: 1408,
      chips: [
        { label: "Real-time GPS", left: 3.7, top: 30.1 },
        { label: "1.2 miles away", left: 5.95, top: 84.5 },
      ],
    },
  },
  steps: {
    eyebrow: "Sending a parcel",
    title: "How shipping works",
    description: "Four simple steps from booking to delivery. No printer, no drop-off point.",
  },
  tracking: {
    eyebrow: "Tracking",
    title: "Tracking that keeps you in the loop",
    description:
      "Everything you need to know about your parcel, in one place, from the moment it's booked.",
  },
  statuses: {
    eyebrow: "Status guide",
    title: "Every status, explained",
    description:
      "Your parcel moves through these stages. Tracking shows where it is right now, and when each stage happened.",
  },
  faq: {
    eyebrow: "FAQ",
    title: "Questions about shipping & tracking",
    items: [
      {
        question: "Where do I find my tracking number?",
        answer:
          "It's in your booking confirmation and in your Parcelo account. Enter it above, or on the home page, to see your parcel's status.",
      },
      {
        question: "How often is tracking updated?",
        answer:
          "Every time your parcel changes status: when a rider is assigned, when it's picked up, while it's on its way, and when it's delivered.",
      },
      {
        question: "Can I contact my rider?",
        answer:
          "Yes. Once a rider is assigned, tracking shows their name and phone number, and you can message them in the in-app chat.",
      },
      {
        question: "What if I'm not home?",
        answer:
          "Your rider will get in touch to arrange the next step. You can also leave instructions for them in the chat before they arrive.",
      },
      {
        question: "Where do you deliver?",
        answer: "We deliver across the UK.",
      },
      {
        question: "How much does it cost?",
        answer:
          "Prices depend on your parcel's size, the distance and the delivery option you choose.",
        link: { label: "Get an instant quote", href: routes.rates },
      },
    ] satisfies Faq[],
  },
  cta: {
    title: "Ready to send your first parcel?",
    description: "Create a free account and book a collection in minutes.",
    primary: { label: "Create an account", href: routes.register },
    secondary: { label: "Check rates", href: routes.rates },
  },
} as const;
