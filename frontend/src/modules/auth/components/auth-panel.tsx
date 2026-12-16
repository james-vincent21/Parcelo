"use client";

import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type FormEvent,
} from "react";
import { ArrowRight, Eye, EyeOff, Info, LoaderCircle, Lock, Mail, Phone, User } from "lucide-react";
import { AppleLogo, GoogleLogo } from "@/components/shared";
import { cn } from "@/lib/utils";
import { authContent, authProviders, templateNotice, type AuthMode } from "../data/auth-content";

/**
 * Log in / sign up in one card. The tabs switch mode in place (with the URL
 * kept in step), the form fields rise in one after another, and a pill slides
 * under the active tab. Template only: nothing is submitted anywhere yet.
 */
export function AuthPanel({ initialMode }: { initialMode: AuthMode }) {
  const [mode, setMode] = useState(initialMode);
  const [status, setStatus] = useState<"idle" | "loading" | "notice">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copy = authContent[mode];

  useEffect(() => () => clearTimeout(timer.current), []);

  const switchTo = (next: AuthMode) => {
    if (next === mode) return;
    clearTimeout(timer.current);
    setMode(next);
    setStatus("idle");
    window.history.replaceState(null, "", authContent[next].href);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("loading");
    timer.current = setTimeout(() => setStatus("notice"), 900);
  };

  /** Rise-in for the i-th element of the current mode. */
  const enter = (i: number) => ({
    className: "motion-safe:animate-fade-up",
    style: { animationDelay: `${i * 60}ms`, animationDuration: "0.6s" },
  });

  return (
    <div className="relative w-full rounded-[1.75rem] bg-white/80 p-6 shadow-[0_30px_80px_-30px_rgba(13,25,51,0.35)] ring-1 ring-navy-900/8 backdrop-blur-xl motion-safe:animate-fade-up sm:p-9">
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

      <div key={mode}>
        <h1
          {...enter(0)}
          className="mt-8 text-[1.75rem] leading-tight font-bold tracking-tight text-navy-900 motion-safe:animate-fade-up sm:text-3xl"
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
              onClick={() => setStatus("notice")}
              {...enter(2 + i)}
              className={cn(
                "group inline-flex h-12 items-center justify-center gap-2.5 rounded-full text-[15px] font-semibold transition-[background-color,box-shadow,translate] hover:-translate-y-0.5 motion-safe:animate-fade-up",
                provider.id === "google"
                  ? "bg-white text-navy-900 shadow-sm ring-1 ring-navy-900/12 hover:shadow-md"
                  : "bg-black text-white hover:bg-navy-950 hover:shadow-md",
              )}
            >
              {provider.id === "google" ? (
                <GoogleLogo className="size-5" />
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

        {/* Manual */}
        <form onSubmit={onSubmit} className="grid gap-4">
          {mode === "register" && (
            <Field
              {...enter(5)}
              id="auth-name"
              label="Full name"
              icon={User}
              autoComplete="name"
              placeholder="Jane Smith"
            />
          )}
          <Field
            {...enter(mode === "register" ? 6 : 5)}
            id="auth-email"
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
              label="Mobile number"
              icon={Phone}
              type="tel"
              autoComplete="tel"
              placeholder="+44 7700 900123"
            />
          )}
          <PasswordField {...enter(mode === "register" ? 8 : 6)} mode={mode} />

          <div
            {...enter(mode === "register" ? 9 : 7)}
            className="flex items-center justify-between gap-4 text-sm motion-safe:animate-fade-up"
          >
            <label className="flex cursor-pointer items-start gap-2.5 text-navy-900/70">
              <input
                type="checkbox"
                required={mode === "register"}
                className="mt-0.5 size-4 shrink-0 cursor-pointer rounded accent-brand-600"
              />
              {mode === "register" ? (
                <span>I agree to the Terms of Service and Privacy Policy</span>
              ) : (
                <span>Remember me</span>
              )}
            </label>
            {mode === "login" && (
              <button
                type="button"
                onClick={() => setStatus("notice")}
                className="font-semibold whitespace-nowrap text-brand-600 hover:text-brand-700"
              >
                Forgot password?
              </button>
            )}
          </div>

          <div {...enter(mode === "register" ? 10 : 8)} className="motion-safe:animate-fade-up">
            <button
              type="submit"
              disabled={status === "loading"}
              className="group mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-600 text-base font-semibold text-white shadow-sm shadow-brand-900/20 transition-colors hover:bg-brand-700 disabled:opacity-80"
            >
              {status === "loading" ? (
                <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  {copy.submit}
                  <ArrowRight
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          </div>
        </form>

        <div role="status" aria-live="polite">
          {status === "notice" && (
            <p className="mt-4 flex gap-2.5 rounded-2xl bg-navy-50 px-4 py-3 text-sm text-navy-900/75 ring-1 ring-navy-100 motion-safe:animate-fade-up">
              <Info className="mt-0.5 size-4 shrink-0 text-navy-700" aria-hidden="true" />
              {templateNotice}
            </p>
          )}
        </div>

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
    </div>
  );
}

type FieldProps = {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
};

function Field({ id, label, icon: Icon, className, style, ...input }: FieldProps) {
  return (
    <div className={className} style={style}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-navy-900">
        {label}
      </label>
      <div className="relative">
        <Icon
          className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-navy-900/40"
          aria-hidden="true"
        />
        <input id={id} name={id} required className={inputClass} {...input} />
      </div>
    </div>
  );
}

function PasswordField({
  mode,
  className,
  style,
}: {
  mode: AuthMode;
  className?: string;
  style?: CSSProperties;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={className} style={style}>
      <label htmlFor="auth-password" className="mb-1.5 block text-sm font-semibold text-navy-900">
        Password
      </label>
      <div className="relative">
        <Lock
          className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-navy-900/40"
          aria-hidden="true"
        />
        <input
          id="auth-password"
          name="password"
          type={visible ? "text" : "password"}
          required
          minLength={mode === "register" ? 8 : undefined}
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
          className={cn(inputClass, "pr-12")}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute top-1/2 right-2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-navy-900/50 hover:bg-navy-50 hover:text-navy-900"
        >
          {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      </div>
    </div>
  );
}

const inputClass =
  "h-12 w-full rounded-2xl border border-navy-900/12 bg-white pr-4 pl-11 text-[15px] text-navy-900 transition-[border-color,box-shadow] outline-none placeholder:text-navy-900/35 focus:border-brand-600 focus:ring-4 focus:ring-brand-600/12";
