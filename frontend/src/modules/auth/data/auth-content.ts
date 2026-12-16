import { routes } from "@/config/routes";

export type AuthMode = "login" | "register";

/** Copy for the log in / sign up panel. Template only: not wired to a backend yet. */
export const authContent = {
  login: {
    tab: "Log in",
    href: routes.login,
    title: "Welcome back",
    description: "Log in to book, track and manage your deliveries.",
    submit: "Log in",
    switchPrompt: "New to Parcelo?",
    switchLabel: "Create an account",
  },
  register: {
    tab: "Sign up",
    href: routes.register,
    title: "Create your account",
    description: "Send your first parcel in minutes. It's free to sign up.",
    submit: "Create account",
    switchPrompt: "Already have an account?",
    switchLabel: "Log in",
  },
} as const satisfies Record<AuthMode, unknown>;

export const authProviders = [
  { id: "google", label: "Continue with Google" },
  { id: "apple", label: "Continue with Apple" },
] as const;

/** Shown when a form is submitted, since nothing is connected yet. */
export const templateNotice =
  "This is a template: sign-in will be connected when the Parcelo backend is ready.";

/** The visual panel beside the form (large screens). */
export const authShowcase = {
  title: "Deliveries, sorted.",
  description:
    "Book in minutes, follow every step and chat with your rider. One account for all your parcels.",
  updates: [
    { title: "Parcel picked up", detail: "PCL-7F3K92 · 10:24" },
    { title: "James is 10 mins away", detail: "Your Parcelo rider" },
    { title: "Delivered", detail: "Left with you · 11:05" },
  ],
} as const;
