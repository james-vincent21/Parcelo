import { Bike, Package } from "lucide-react";
import { OTP, type SignupRole } from "@parcelo/shared";
import { routes } from "@/config/routes";

export type AuthMode = "login" | "register";

/** Copy for the log in / sign up panel. */
export const authContent = {
  login: {
    tab: "Log in",
    href: routes.login,
    title: "Welcome back",
    description: "Log in to your Parcelo account. We'll take you to the right place.",
    submit: "Log in",
    switchPrompt: "New to Parcelo?",
    switchLabel: "Create an account",
  },
  register: {
    tab: "Sign up",
    href: routes.register,
    switchPrompt: "Already have an account?",
    switchLabel: "Log in",
  },
} as const satisfies Record<AuthMode, unknown>;

/** The first choice when signing up: which kind of account. */
export const roleChoices = [
  { id: "customer", label: "Customer", hint: "Send & track parcels", icon: Package },
  { id: "rider", label: "Rider", hint: "Deliver & earn", icon: Bike },
] as const satisfies readonly { id: SignupRole; label: string; hint: string; icon: unknown }[];

/** Sign-up heading, intro and button text for each account type. */
export const signupCopy = {
  customer: {
    title: "Create your account",
    description: "Send your first parcel in minutes. It's free to sign up.",
    submit: "Create account",
  },
  rider: {
    title: "Ride with Parcelo",
    description:
      "Deliver parcels on your own schedule. Sign up, then we check your details before your first job.",
    submit: "Create rider account",
  },
} as const satisfies Record<SignupRole, unknown>;

export const authProviders = [
  { id: "google", label: "Continue with Google" },
  { id: "apple", label: "Continue with Apple" },
] as const;

const minutes = Math.round(OTP.expiresInSeconds / 60);

export const verifyContent = {
  title: "Check your email",
  description: (email: string) =>
    `We sent a ${OTP.length}-character code to ${email}. It works for ${minutes} minutes.`,
  submit: "Verify email",
  resend: "Send a new code",
  noEmail: "Open this page from the sign-up form, so we know which email to verify.",
  success: {
    title: "Email verified",
    description: "Your Parcelo account is ready. Let's get your first parcel moving.",
    action: "Go to my account",
  },
} as const;

export const resetContent = {
  request: {
    title: "Forgot your password?",
    description: "Enter your email and we'll send you a code to choose a new one.",
    submit: "Send code",
  },
  reset: {
    title: "Choose a new password",
    description: (email: string) =>
      `If ${email} has a Parcelo account, a ${OTP.length}-character code is on its way. Enter it below with your new password.`,
    submit: "Save new password",
    resend: "Send a new code",
    changeEmail: "Use a different email",
  },
  success: {
    title: "Password changed",
    description: "You're all set. Log in with your new password.",
    action: "Log in",
  },
  back: "Back to log in",
} as const;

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
