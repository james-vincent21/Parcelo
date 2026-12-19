"use client";

import { Check } from "lucide-react";
import type { SignupRole } from "@parcelo/shared";
import { cn } from "@/lib/utils";
import { roleChoices } from "../data/auth-content";

/**
 * "Continue as Customer / Rider": two cards that behave as one radio group.
 * Arrow keys move between them, like native radios.
 */
export function RolePicker({
  value,
  onChange,
  className,
}: {
  value: SignupRole;
  onChange: (role: SignupRole) => void;
  className?: string;
}) {
  const move = (step: number) => {
    const index = roleChoices.findIndex((choice) => choice.id === value);
    const next = roleChoices[(index + step + roleChoices.length) % roleChoices.length];
    if (!next) return;
    onChange(next.id);
    document.getElementById(`role-${next.id}`)?.focus();
  };

  return (
    <div className={className}>
      <p id="role-label" className="text-sm font-semibold text-navy-900/70">
        Continue as
      </p>
      <div
        role="radiogroup"
        aria-labelledby="role-label"
        className="mt-2.5 grid grid-cols-2 gap-3"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            move(1);
          } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            move(-1);
          }
        }}
      >
        {roleChoices.map(({ id, label, hint, icon: Icon }) => {
          const selected = value === id;
          return (
            <button
              key={id}
              id={`role-${id}`}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(id)}
              className={cn(
                "group relative flex items-center gap-3 rounded-2xl p-3 text-left transition-[background-color,box-shadow,translate] outline-none focus-visible:ring-4 focus-visible:ring-brand-600/25 sm:p-3.5",
                selected
                  ? "bg-brand-50/70 shadow-sm ring-2 ring-brand-600"
                  : "bg-white ring-1 ring-navy-900/12 hover:-translate-y-0.5 hover:shadow-md hover:ring-navy-900/20",
              )}
            >
              <span
                className={cn(
                  "inline-flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors sm:size-11",
                  selected
                    ? "bg-brand-600 text-white"
                    : "bg-cool-grey text-navy-700 group-hover:text-navy-900",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-navy-900">{label}</span>
                <span className="block text-xs leading-snug text-navy-900/55 sm:text-[13px]">
                  {hint}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-2 right-2 inline-flex size-5 items-center justify-center rounded-full bg-brand-600 text-white transition-[opacity,scale] duration-300",
                  selected ? "scale-100 opacity-100" : "scale-50 opacity-0",
                )}
              >
                <Check className="size-3" strokeWidth={3} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
