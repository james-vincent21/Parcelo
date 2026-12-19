import { BellRing, MessageCircle, Package, Zap, type LucideIcon } from "lucide-react";

/** "Mobile apps — coming soon": the Android and iOS apps, before launch. */
export const appsContent = {
  badge: "Coming soon",
  title: "Mobile apps for",
  highlight: "Android & iOS",
  description:
    "Book a delivery in seconds, follow every step and chat with your rider, all from your phone. The Parcelo app is on its way to the App Store and Google Play.",
  note: "Launching soon on iPhone and Android.",
} as const;

export const appFeatures: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Zap,
    title: "Book in seconds",
    description: "Saved addresses and one-tap rebooking.",
  },
  {
    icon: BellRing,
    title: "Instant alerts",
    description: "A push notification at every status change.",
  },
  {
    icon: MessageCircle,
    title: "Chat or call your rider",
    description: "Talk to your rider right from the app.",
  },
  {
    icon: Package,
    title: "Every parcel in one place",
    description: "Track, review and repeat past deliveries.",
  },
];

export type AppStore = {
  id: "app-store" | "google-play";
  /** Small line above the store name; the apps aren't out yet. */
  kicker: string;
  name: string;
};

export const appStores: AppStore[] = [
  { id: "app-store", kicker: "Coming soon to the", name: "App Store" },
  { id: "google-play", kicker: "Coming soon on", name: "Google Play" },
];

/** Example data shown on the phone screens (fictional, like the tracking demo). */
export const appPreview = {
  label:
    "Preview of the Parcelo app on an iPhone and an Android phone: live parcel tracking, and a chat with the rider.",
  code: "PCL-7F3K92",
  eta: "11:00 – 11:30 am",
  timeline: [
    { label: "Booked", time: "10:02", state: "done" },
    { label: "Picked up", time: "10:24", state: "done" },
    { label: "In transit", time: "10:31", state: "current" },
    { label: "Delivered", time: "Soon", state: "pending" },
  ],
  rider: { name: "James", initials: "J", role: "Your Parcelo rider" },
  banner: { title: "Your rider is nearby", body: "James is about 10 minutes away 👋" },
  /** The chat plays out one message at a time; width is the bubble's (in SVG units). */
  chat: [
    { from: "rider", text: "Picked up your parcel 📦", width: 196 },
    { from: "me", text: "Amazing, thank you!", width: 160 },
    { from: "rider", text: "About 10 mins away 👋", width: 180 },
    { from: "me", text: "Great, see you soon 🙌", width: 182 },
  ],
} as const;
