"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A white panel used by every tab. */
export function Panel({
  title,
  actions,
  children,
  className,
}: {
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("rounded-[1.75rem] bg-white p-5 ring-1 ring-navy-900/8 sm:p-6", className)}
    >
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-lg font-bold text-navy-900">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Loading() {
  return (
    <div className="grid grid-cols-1 gap-2" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-16 animate-pulse rounded-2xl bg-cool-grey" />
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-cool-grey p-6 text-center text-navy-900/60">{children}</p>;
}

export function Chips<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string; count?: number }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          aria-pressed={value === option.id}
          className={cn(
            "h-9 rounded-full px-3.5 text-sm font-semibold ring-1 transition-colors",
            value === option.id
              ? "bg-navy-900 text-white ring-navy-900"
              : "bg-white text-navy-900/70 ring-navy-900/12 hover:ring-navy-900/30",
          )}
        >
          {option.label}
          {option.count !== undefined && <span className="ml-1.5 opacity-60">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SmallButton({
  tone,
  onClick,
  children,
  disabled,
}: {
  tone: "good" | "bad" | "plain";
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "h-8 rounded-full px-3 text-sm font-semibold transition-colors disabled:opacity-50",
        tone === "good" && "bg-emerald-500 text-white hover:bg-emerald-600",
        tone === "bad" && "text-red-700 ring-1 ring-red-200 hover:bg-red-50",
        tone === "plain" && "text-navy-900 ring-1 ring-navy-900/15 hover:bg-cool-grey",
      )}
    >
      {children}
    </button>
  );
}
