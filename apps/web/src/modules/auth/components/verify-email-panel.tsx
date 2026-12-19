"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck, RotateCw } from "lucide-react";
import { toast } from "react-toastify";
import { OTP, isCompleteOtp } from "@parcelo/shared";
import { ButtonLink } from "@/components/ui";
import { routes } from "@/config/routes";
import { authClient } from "@/lib/auth-client";
import { verifyContent } from "../data/auth-content";
import { authErrorMessage, isCooldownError } from "../lib/errors";
import { safeNext } from "../lib/links";
import { useCountdown } from "../lib/use-countdown";
import { AuthCard, SubmitButton, enter } from "./form-parts";
import { OtpInput } from "./otp-input";
import { SuccessState } from "./success-state";

/**
 * /verify-email?email=…: enter the code from the sign-up email. A correct
 * code verifies the email and signs the person in, then a success screen
 * takes them to their account.
 */
export function VerifyEmailPanel() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email")?.trim() ?? "";
  const next = safeNext(params.get("next"));

  const [code, setCode] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null);
  const [done, setDone] = useState(false);
  const cooldown = useCountdown(params.get("sent") ? OTP.resendCooldownSeconds : 0);

  // After success, move on by itself after a moment.
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => router.replace(next), 3500);
    return () => clearTimeout(timer);
  }, [done, next, router]);

  if (!email) {
    return (
      <AuthCard>
        <h1 className="text-2xl font-bold text-navy-900">{verifyContent.title}</h1>
        <p className="mt-3 text-navy-900/60">{verifyContent.noEmail}</p>
        <ButtonLink href={routes.register} className="mt-7 w-full" size="lg">
          Go to sign up
        </ButtonLink>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard>
        <SuccessState
          title={verifyContent.success.title}
          description={verifyContent.success.description}
        >
          <ButtonLink href={next} size="lg" className="w-full" replace>
            {verifyContent.success.action}
          </ButtonLink>
        </SuccessState>
      </AuthCard>
    );
  }

  const verify = async (otp: string) => {
    if (busy || !isCompleteOtp(otp)) return;
    setBusy("verify");
    setInvalid(false);
    const { error } = await authClient.emailOtp.verifyEmail({ email, otp });
    setBusy(null);
    if (error) {
      setInvalid(true);
      setCode("");
      toast.error(authErrorMessage(error));
      return;
    }
    toast.success("Email verified. Welcome to Parcelo!");
    setDone(true);
    router.refresh();
  };

  const resend = async () => {
    if (busy || cooldown.secondsLeft > 0) return;
    setBusy("resend");
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "email-verification",
    });
    setBusy(null);
    if (isCooldownError(error)) {
      cooldown.start(error.retryAfter ?? OTP.resendCooldownSeconds);
      toast.info(authErrorMessage(error));
      return;
    }
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    cooldown.start(OTP.resendCooldownSeconds);
    setInvalid(false);
    setCode("");
    toast.success("A new code is on its way.");
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void verify(code);
  };

  return (
    <AuthCard>
      <span
        {...enter(0)}
        className="inline-flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 motion-safe:animate-fade-up"
      >
        <MailCheck className="size-7" aria-hidden="true" />
      </span>
      <h1
        {...enter(1)}
        className="mt-6 text-[1.75rem] leading-tight font-bold tracking-tight text-navy-900 motion-safe:animate-fade-up sm:text-3xl"
      >
        {verifyContent.title}
      </h1>
      <p {...enter(2)} className="mt-2 text-navy-900/60 motion-safe:animate-fade-up">
        {verifyContent.description(email)}
      </p>

      <form onSubmit={onSubmit} className="mt-8 grid gap-6">
        <div {...enter(3)} className="motion-safe:animate-fade-up">
          <OtpInput
            value={code}
            onChange={(value) => {
              setCode(value);
              setInvalid(false);
            }}
            onComplete={verify}
            invalid={invalid}
            disabled={busy === "verify"}
            autoFocus
          />
        </div>
        <div {...enter(4)} className="motion-safe:animate-fade-up">
          <SubmitButton busy={busy === "verify"} disabled={!isCompleteOtp(code)}>
            {verifyContent.submit}
          </SubmitButton>
        </div>
      </form>

      <div
        {...enter(5)}
        className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm motion-safe:animate-fade-up"
      >
        <span className="text-navy-900/60">Didn&apos;t get it? Check spam, or</span>
        <button
          type="button"
          onClick={resend}
          disabled={busy !== null || cooldown.secondsLeft > 0}
          className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700 disabled:cursor-not-allowed disabled:text-navy-900/40"
        >
          <RotateCw
            className={busy === "resend" ? "size-4 animate-spin" : "size-4"}
            aria-hidden="true"
          />
          {cooldown.secondsLeft > 0
            ? `${verifyContent.resend} in ${cooldown.secondsLeft}s`
            : verifyContent.resend}
        </button>
      </div>

      <p
        {...enter(6)}
        className="mt-8 text-center text-sm text-navy-900/60 motion-safe:animate-fade-up"
      >
        Wrong email?{" "}
        <Link href={routes.register} className="font-semibold text-brand-600 hover:text-brand-700">
          Sign up again
        </Link>
      </p>
    </AuthCard>
  );
}
