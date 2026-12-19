import { Suspense, type ReactNode } from "react";
import { Container } from "@/components/ui";
import type { AuthMode } from "../data/auth-content";
import { AuthPanel, AuthPanelFromUrl } from "./auth-panel";
import { AuthShowcase } from "./auth-showcase";
import { ForgotPasswordPanel } from "./forgot-password-panel";
import { AuthCard } from "./form-parts";
import { VerifyEmailPanel } from "./verify-email-panel";

/** The shared auth layout: the photo showcase on large screens, the card beside it. */
function AuthShell({ children }: { children: ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden bg-linear-to-b from-cool-grey to-white py-10 sm:py-14 lg:py-16">
      <div
        aria-hidden="true"
        className="absolute -top-40 left-1/2 -z-10 size-[44rem] -translate-x-1/2 rounded-full bg-brand-100/40 blur-3xl lg:left-3/4"
      />
      <Container className="grid items-stretch gap-8 lg:grid-cols-[1fr_1.05fr] xl:gap-10">
        <AuthShowcase className="hidden lg:flex" />
        <div className="mx-auto flex w-full max-w-lg items-center lg:max-w-none">{children}</div>
      </Container>
    </section>
  );
}

/** Placeholder card while a panel that reads the URL loads. */
function CardFallback() {
  return (
    <AuthCard className="min-h-[28rem] animate-pulse">
      <span className="block size-14 rounded-2xl bg-navy-50" />
      <span className="mt-6 block h-8 w-2/3 rounded-lg bg-navy-50" />
      <span className="mt-3 block h-4 w-full rounded bg-navy-50" />
    </AuthCard>
  );
}

/** /login and /register (?as=rider): the same page, opened on a different tab. */
export function AuthPage({ mode }: { mode: AuthMode }) {
  return (
    <AuthShell>
      <Suspense fallback={<AuthPanel initialMode={mode} />}>
        <AuthPanelFromUrl mode={mode} />
      </Suspense>
    </AuthShell>
  );
}

/** /verify-email?email=… */
export function VerifyEmailPage() {
  return (
    <AuthShell>
      <Suspense fallback={<CardFallback />}>
        <VerifyEmailPanel />
      </Suspense>
    </AuthShell>
  );
}

/** /forgot-password(?email=…) */
export function ForgotPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<CardFallback />}>
        <ForgotPasswordPanel />
      </Suspense>
    </AuthShell>
  );
}
