"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle, Mail, Phone, User } from "lucide-react";
import { toast } from "react-toastify";
import { PASSWORD, type SignupRole } from "@parcelo/shared";
import { Logo } from "@/components/layout/logo";
import { AppleLogo, GoogleLogo } from "@/components/shared";
import { routes } from "@/config/routes";
import { authClient } from "@/lib/auth-client";
import { roleFromParam, roleHome } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { authContent, authProviders, signupCopy, type AuthMode } from "../data/auth-content";
import { authErrorMessage } from "../lib/errors";
import { safeNext, verifyEmailHref } from "../lib/links";
import { AuthCard, Field, PasswordField, SubmitButton, enter, formText } from "./form-parts";
import { RolePicker } from "./role-picker";

/**
 * Adds the chosen account type to an email sign-up / sign-in body. The API
 * reads `accountType` (it isn't a user field, so Better Auth's client types
 * don't know it).
 */
const withAccountType = <T extends object>(body: T, role: SignupRole): T => ({
  ...body,
  accountType: role,
});

/**
 * Log in / sign up in one card. The tabs switch mode in place (with the URL
 * kept in step) and a pill slides under the active tab.
 *
 * Signing up starts with Customer or Rider (kept in the URL as ?as=rider),
 * sent to the API with the sign-up, email or Google, to set the new
 * account's role. Logging in asks nothing: the account's saved role decides
 * where the person lands (customers on /profile, riders on /rider).
 *
 * - Log in: email + password, or Google. An unverified email is sent a code
 *   and taken to /verify-email.
 * - Sign up: creates the account; the API emails a code, and the person
 *   confirms it on /verify-email before they can log in.
 */
export function AuthPanel({
  initialMode,
  initialRole = "customer",
}: {
  initialMode: AuthMode;
  initialRole?: SignupRole;
}) {
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(initialRole);
  const [busy, setBusy] = useState<"form" | "google" | null>(null);
  const copy =
    mode === "register" ? { ...authContent.register, ...signupCopy[role] } : authContent.login;

  /** ?next= from the URL, when it's a path on this site. */
  const nextParam = () => new URLSearchParams(window.location.search).get("next");

  /**
   * Where to go once signed in: ?next=, else the role's home. When the role
   * isn't known here yet (Google, or verifying an email first), go through
   * /auth/continue, which looks it up.
   */
  const nextRoute = (role?: string) => {
    if (role) return safeNext(nextParam(), roleHome(role));
    const next = nextParam();
    return `${routes.authContinue}${next ? `?next=${encodeURIComponent(next)}` : ""}` as Route;
  };

  // Show a Google sign-in error (?error=) once, then drop it from the URL so
  // a refresh doesn't show it again.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    if (!error) return;
    // Wait a tick: on a fresh page load this runs before the <Toaster /> in
    // the root layout has mounted, and a toast sent then is lost. Not
    // cancelled on unmount, since the URL is cleaned up straight away.
    setTimeout(() => {
      toast.error(
        error === "account_not_linked"
          ? "This Google account can't be linked to that email. Log in with your password."
          : "Google sign-in didn't finish. Please try again.",
      );
    }, 0);
    params.delete("error");
    const query = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (query ? `?${query}` : ""));
  }, []);

  const switchTo = (target: AuthMode) => {
    if (target === mode) return;
    setMode(target);
    window.history.replaceState(null, "", authContent[target].href + window.location.search);
  };

  /** Picks Customer / Rider and keeps ?as= in step, so links and refreshes keep it. */
  const chooseRole = (next: SignupRole) => {
    setRole(next);
    const params = new URLSearchParams(window.location.search);
    if (next === "customer") params.delete("as");
    else params.set("as", next);
    const query = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (query ? `?${query}` : ""));
  };

  const logIn = async (form: FormData) => {
    const email = formText(form, "email");
    const { data, error } = await authClient.signIn.email({
      email,
      password: String(form.get("password") ?? ""),
      rememberMe: form.get("remember") === "on",
    });

    if (error?.code === "EMAIL_NOT_VERIFIED") {
      // Send a fresh code (a cooldown error just means one was sent recently).
      await authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" });
      toast.info("Please verify your email first. We've sent you a code.");
      router.push(verifyEmailHref(email, { sent: true, next: nextRoute() }));
      return;
    }
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    toast.success("Welcome back!");
    // The account's own role picks the page: riders to /rider, customers to /profile.
    router.replace(nextRoute(data.user.role ?? "customer"));
    router.refresh();
  };

  const signUp = async (form: FormData) => {
    const email = formText(form, "email");
    const { error } = await authClient.signUp.email(
      withAccountType(
        {
          name: formText(form, "name"),
          email,
          phone: formText(form, "phone"),
          password: String(form.get("password") ?? ""),
        },
        role,
      ),
    );
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    toast.success(
      role === "rider"
        ? "Rider account created. Check your email for the code."
        : "Account created. Check your email for the code.",
    );
    router.push(verifyEmailHref(email, { sent: true, next: nextRoute(role) }));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy("form");
    try {
      const form = new FormData(event.currentTarget);
      await (mode === "login" ? logIn(form) : signUp(form));
    } finally {
      setBusy(null);
    }
  };

  const continueWith = async (provider: (typeof authProviders)[number]["id"]) => {
    if (provider === "apple") {
      toast.info("Sign in with Apple is coming soon.");
      return;
    }
    if (busy) return;
    setBusy("google");
    const origin = window.location.origin;
    const { error } = await authClient.signIn.social({
      provider: "google",
      // The role isn't known until Google answers, so /auth/continue picks the page.
      callbackURL: origin + nextRoute(),
      errorCallbackURL: origin + authContent[mode].href,
      // Signing up: carried through Google and back to set the new account's
      // role. Logging in: nothing to send; an existing account keeps its role,
      // and a brand-new one starts as a customer.
      ...(mode === "register" && { additionalData: { accountType: role } }),
    });
    // On success the browser is already leaving for Google.
    if (error) {
      toast.error(authErrorMessage(error));
      setBusy(null);
    }
  };

  const typedEmail = () =>
    (document.getElementById("auth-email") as HTMLInputElement | null)?.value.trim() ?? "";

  return (
    <AuthCard>
      <div className="mb-7 flex justify-center">
        <Logo imageClassName="h-14 w-auto sm:h-16" />
      </div>

      {/* Mode switch with a sliding pill */}
      <div className="relative grid grid-cols-2 rounded-full bg-cool-grey p-1 ring-1 ring-navy-900/5">
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white shadow-sm ring-1 ring-navy-900/5 transition-transform duration-500 ease-(--ease-out-quart)",
            mode === "register" && "translate-x-full",
          )}
        />
        {(["login", "register"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => switchTo(key)}
            aria-pressed={mode === key}
            className={cn(
              "relative h-10 rounded-full text-sm font-semibold transition-colors",
              mode === key ? "text-navy-900" : "text-navy-900/50 hover:text-navy-900",
            )}
          >
            {authContent[key].tab}
          </button>
        ))}
      </div>

      {mode === "register" && <RolePicker value={role} onChange={chooseRole} className="mt-6" />}

      <div key={mode}>
        <h1
          {...enter(0)}
          className="mt-7 text-[1.75rem] leading-tight font-bold tracking-tight text-navy-900 motion-safe:animate-fade-up sm:text-3xl"
        >
          {copy.title}
        </h1>
        <p {...enter(1)} className="mt-2 text-navy-900/60 motion-safe:animate-fade-up">
          {copy.description}
        </p>

        {/* Social sign-in */}
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          {authProviders.map((provider, i) => (
            <button
              key={provider.id}
              type="button"
              onClick={() => continueWith(provider.id)}
              disabled={busy === "google"}
              {...enter(2 + i)}
              className={cn(
                "group inline-flex h-12 items-center justify-center gap-2.5 rounded-full text-[15px] font-semibold transition-[background-color,box-shadow,translate] hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-70 motion-safe:animate-fade-up",
                provider.id === "google"
                  ? "bg-white text-navy-900 shadow-sm ring-1 ring-navy-900/12 hover:shadow-md"
                  : "bg-black text-white hover:bg-navy-950 hover:shadow-md",
              )}
            >
              {provider.id === "google" ? (
                busy === "google" ? (
                  <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                ) : (
                  <GoogleLogo className="size-5" />
                )
              ) : (
                <AppleLogo className="size-5 -translate-y-px" />
              )}
              {provider.label}
            </button>
          ))}
        </div>

        <div
          {...enter(4)}
          className="my-7 flex items-center gap-4 text-xs font-medium tracking-wide text-navy-900/45 uppercase motion-safe:animate-fade-up"
        >
          <span className="h-px flex-1 bg-navy-900/10" />
          or with email
          <span className="h-px flex-1 bg-navy-900/10" />
        </div>

        {/* Email and password */}
        <form onSubmit={onSubmit} className="grid gap-4">
          {mode === "register" && (
            <Field
              {...enter(5)}
              id="auth-name"
              name="name"
              label="Full name"
              icon={User}
              autoComplete="name"
              placeholder="Jane Smith"
            />
          )}
          <Field
            {...enter(mode === "register" ? 6 : 5)}
            id="auth-email"
            name="email"
            label="Email"
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder="you@example.co.uk"
          />
          {mode === "register" && (
            <Field
              {...enter(7)}
              id="auth-phone"
              name="phone"
              label="Mobile number"
              icon={Phone}
              type="tel"
              autoComplete="tel"
              placeholder="+44 7700 900123"
            />
          )}
          <PasswordField
            {...enter(mode === "register" ? 8 : 6)}
            id="auth-password"
            isNew={mode === "register"}
            minLength={mode === "register" ? PASSWORD.minLength : undefined}
          />

          <div
            {...enter(mode === "register" ? 9 : 7)}
            className="flex items-center justify-between gap-4 text-sm motion-safe:animate-fade-up"
          >
            <label className="flex cursor-pointer items-start gap-2.5 text-navy-900/70">
              <input
                type="checkbox"
                name={mode === "register" ? "terms" : "remember"}
                required={mode === "register"}
                defaultChecked={mode === "login"}
                className="mt-0.5 size-4 shrink-0 cursor-pointer rounded accent-brand-600"
              />
              {mode === "register" ? (
                <span>I agree to the Terms of Service and Privacy Policy</span>
              ) : (
                <span>Remember me</span>
              )}
            </label>
            {mode === "login" && (
              <Link
                href={routes.forgotPassword}
                onClick={(event) => {
                  const email = typedEmail();
                  if (!email) return;
                  event.preventDefault();
                  router.push(
                    `${routes.forgotPassword}?email=${encodeURIComponent(email)}` as Route,
                  );
                }}
                className="font-semibold whitespace-nowrap text-brand-600 hover:text-brand-700"
              >
                Forgot password?
              </Link>
            )}
          </div>

          <div
            {...enter(mode === "register" ? 10 : 8)}
            className="mt-2 motion-safe:animate-fade-up"
          >
            <SubmitButton busy={busy === "form"}>{copy.submit}</SubmitButton>
          </div>
        </form>

        <p
          {...enter(11)}
          className="mt-7 text-center text-sm text-navy-900/60 motion-safe:animate-fade-up"
        >
          {copy.switchPrompt}{" "}
          <button
            type="button"
            onClick={() => switchTo(mode === "login" ? "register" : "login")}
            className="font-semibold text-brand-600 hover:text-brand-700"
          >
            {copy.switchLabel}
          </button>
        </p>
      </div>
    </AuthCard>
  );
}

/**
 * The panel with Customer / Rider taken from ?as=. Reading the URL needs a
 * Suspense boundary; its fallback is the plain (customer) panel, so the
 * static page still shows the full form straight away.
 */
export function AuthPanelFromUrl({ mode }: { mode: AuthMode }) {
  const as = roleFromParam(useSearchParams().get("as"));
  return <AuthPanel initialMode={mode} initialRole={as} />;
}
