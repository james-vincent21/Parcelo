"use client";

import { useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

/** The white frosted card every auth screen sits in. */
export function AuthCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative w-full rounded-[1.75rem] bg-white/80 p-6 shadow-[0_30px_80px_-30px_rgba(13,25,51,0.35)] ring-1 ring-navy-900/8 backdrop-blur-xl motion-safe:animate-fade-up sm:p-9",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Rise-in for the i-th element of a screen. */
export const enter = (i: number) => ({
  style: { animationDelay: `${i * 60}ms`, animationDuration: "0.6s" } satisfies CSSProperties,
});

export const inputClass =
  "h-12 w-full rounded-2xl border border-navy-900/12 bg-white pr-4 pl-11 text-[15px] text-navy-900 transition-[border-color,box-shadow] outline-none placeholder:text-navy-900/35 focus:border-brand-600 focus:ring-4 focus:ring-brand-600/12 aria-invalid:border-brand-600";

type FieldProps = {
  id: string;
  name: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
  className?: string;
  style?: CSSProperties;
};

export function Field({
  id,
  label,
  icon: Icon,
  className,
  style,
  required = true,
  ...input
}: FieldProps) {
  return (
    <div className={cn("motion-safe:animate-fade-up", className)} style={style}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-navy-900">
        {label}
      </label>
      <div className="relative">
        <Icon
          className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-navy-900/40"
          aria-hidden="true"
        />
        <input id={id} required={required} className={inputClass} {...input} />
      </div>
    </div>
  );
}

export function PasswordField({
  id,
  name = "password",
  label = "Password",
  isNew,
  minLength,
  className,
  style,
}: {
  id: string;
  name?: string;
  label?: string;
  /** A password being chosen (vs. typed to log in): changes autofill and hint. */
  isNew: boolean;
  minLength?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={cn("motion-safe:animate-fade-up", className)} style={style}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-navy-900">
        {label}
      </label>
      <div className="relative">
        <Lock
          className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-navy-900/40"
          aria-hidden="true"
        />
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          autoComplete={isNew ? "new-password" : "current-password"}
          placeholder={isNew ? `At least ${minLength ?? 8} characters` : "Your password"}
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

export function SubmitButton({
  busy,
  children,
  disabled,
}: {
  busy: boolean;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      aria-busy={busy}
      className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-600 text-base font-semibold text-white shadow-sm shadow-brand-900/20 transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy ? (
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      ) : (
        <>
          {children}
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </>
      )}
    </button>
  );
}

/** Reads a text field from a submitted form. */
export const formText = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
