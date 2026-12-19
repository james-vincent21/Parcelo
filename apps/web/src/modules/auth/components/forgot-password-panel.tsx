"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, KeyRound, Mail, RotateCw } from "lucide-react";
import { toast } from "react-toastify";
import { OTP, PASSWORD, isCompleteOtp } from "@parcelo/shared";
import { ButtonLink } from "@/components/ui";
import { routes } from "@/config/routes";
import { authClient } from "@/lib/auth-client";
import { resetContent } from "../data/auth-content";
import { authErrorMessage, isCooldownError } from "../lib/errors";
import { useCountdown } from "../lib/use-countdown";
import { AuthCard, Field, PasswordField, SubmitButton, enter, formText } from "./form-parts";
import { OtpInput } from "./otp-input";
import { SuccessState } from "./success-state";

type Step = "request" | "reset" | "done";

/**
 * /forgot-password in three steps:
 * 1. Enter your email: a code is sent (the answer is the same whether or not
 *    the email has an account, so the page can't be used to find accounts).
 * 2. Enter the code and a new password.
 * 3. Done: log in with the new password. Other sessions are signed out.
 */
export function ForgotPasswordPanel() {
  const params = useSearchParams();
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState(params.get("email")?.trim() ?? "");
  const [code, setCode] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState<"send" | "reset" | null>(null);
  const cooldown = useCountdown();

  /** Asks for a code. Returns false only on a real failure. */
  const sendCode = async (to: string) => {
    const { error } = await authClient.emailOtp.requestPasswordReset({ email: to });
    if (isCooldownError(error)) {
      cooldown.start(error.retryAfter ?? OTP.resendCooldownSeconds);
      toast.info(authErrorMessage(error));
      return true;
    }
    if (error) {
      toast.error(authErrorMessage(error));
      return false;
    }
    cooldown.start(OTP.resendCooldownSeconds);
    return true;
  };

  const onRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const to = formText(new FormData(event.currentTarget), "email").toLowerCase();
    setBusy("send");
    const ok = await sendCode(to);
    setBusy(null);
    if (!ok) return;
    setEmail(to);
    setCode("");
    setStep("reset");
  };

  const onResend = async () => {
    if (busy || cooldown.secondsLeft > 0) return;
    setBusy("send");
    if (await sendCode(email)) toast.success("A new code is on its way.");
    setBusy(null);
  };

  const onReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) {
      toast.error("The two passwords don't match.");
      return;
    }
    if (!isCompleteOtp(code)) {
      setInvalid(true);
      toast.error(`Enter the ${OTP.length}-character code from the email.`);
      return;
    }

    setBusy("reset");
    const { error } = await authClient.emailOtp.resetPassword({ email, otp: code, password });
    setBusy(null);
    if (error) {
      if (error.code?.includes("OTP") || error.code === "TOO_MANY_ATTEMPTS") {
        setInvalid(true);
        setCode("");
      }
      toast.error(authErrorMessage(error));
      return;
    }
    toast.success("Password changed.");
    setStep("done");
  };

  if (step === "done") {
    return (
      <AuthCard>
        <SuccessState
          title={resetContent.success.title}
          description={resetContent.success.description}
        >
          <ButtonLink href={routes.login} size="lg" className="w-full" replace>
            {resetContent.success.action}
          </ButtonLink>
        </SuccessState>
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <div key={step}>
        <span
          {...enter(0)}
          className="inline-flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 motion-safe:animate-fade-up"
        >
          <KeyRound className="size-7" aria-hidden="true" />
        </span>

        {step === "request" ? (
          <>
            <h1
              {...enter(1)}
              className="mt-6 text-[1.75rem] leading-tight font-bold tracking-tight text-navy-900 motion-safe:animate-fade-up sm:text-3xl"
            >
              {resetContent.request.title}
            </h1>
            <p {...enter(2)} className="mt-2 text-navy-900/60 motion-safe:animate-fade-up">
              {resetContent.request.description}
            </p>
            <form onSubmit={onRequest} className="mt-8 grid gap-5">
              <Field
                {...enter(3)}
                id="reset-email"
                name="email"
                label="Email"
                icon={Mail}
                type="email"
                autoComplete="email"
                placeholder="you@example.co.uk"
                defaultValue={email}
              />
              <div {...enter(4)} className="motion-safe:animate-fade-up">
                <SubmitButton busy={busy === "send"}>{resetContent.request.submit}</SubmitButton>
              </div>
            </form>
          </>
        ) : (
          <>
            <h1
              {...enter(1)}
              className="mt-6 text-[1.75rem] leading-tight font-bold tracking-tight text-navy-900 motion-safe:animate-fade-up sm:text-3xl"
            >
              {resetContent.reset.title}
            </h1>
            <p {...enter(2)} className="mt-2 text-navy-900/60 motion-safe:animate-fade-up">
              {resetContent.reset.description(email)}
            </p>

            <form onSubmit={onReset} className="mt-8 grid gap-5">
              <div {...enter(3)} className="motion-safe:animate-fade-up">
                <span className="mb-2 block text-sm font-semibold text-navy-900">Code</span>
                <OtpInput
                  value={code}
                  onChange={(value) => {
                    setCode(value);
                    setInvalid(false);
                  }}
                  invalid={invalid}
                  disabled={busy === "reset"}
                  autoFocus
                />
              </div>
              <PasswordField
                {...enter(4)}
                id="reset-password"
                label="New password"
                isNew
                minLength={PASSWORD.minLength}
              />
              <PasswordField
                {...enter(5)}
                id="reset-confirm"
                name="confirm"
                label="Confirm new password"
                isNew
                minLength={PASSWORD.minLength}
              />
              <div {...enter(6)} className="mt-1 motion-safe:animate-fade-up">
                <SubmitButton busy={busy === "reset"}>{resetContent.reset.submit}</SubmitButton>
              </div>
            </form>

            <div
              {...enter(7)}
              className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm motion-safe:animate-fade-up"
            >
              <button
                type="button"
                onClick={() => setStep("request")}
                className="font-semibold text-navy-900/60 hover:text-navy-900"
              >
                {resetContent.reset.changeEmail}
              </button>
              <button
                type="button"
                onClick={onResend}
                disabled={busy !== null || cooldown.secondsLeft > 0}
                className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700 disabled:cursor-not-allowed disabled:text-navy-900/40"
              >
                <RotateCw
                  className={busy === "send" ? "size-4 animate-spin" : "size-4"}
                  aria-hidden="true"
                />
                {cooldown.secondsLeft > 0
                  ? `${resetContent.reset.resend} in ${cooldown.secondsLeft}s`
                  : resetContent.reset.resend}
              </button>
            </div>
          </>
        )}

        <p {...enter(8)} className="mt-8 text-center text-sm motion-safe:animate-fade-up">
          <Link
            href={routes.login}
            className="inline-flex items-center gap-1.5 font-semibold text-navy-900/60 hover:text-navy-900"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {resetContent.back}
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}
