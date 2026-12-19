import type { ReactNode } from "react";

/**
 * The "done" screen: a ring pops in, the tick draws itself, then the text and
 * action rise in.
 */
export function SuccessState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center py-6 text-center">
      <div className="relative">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-emerald-400/30 motion-safe:animate-ping-once"
        />
        <svg
          viewBox="0 0 80 80"
          className="relative size-20 motion-safe:animate-pop-in"
          aria-hidden="true"
        >
          <circle cx="40" cy="40" r="38" className="fill-emerald-500" />
          <path
            d="M24 41.5 35 52l21-23"
            fill="none"
            stroke="white"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            className="[stroke-dasharray:1] motion-safe:animate-draw-check"
          />
        </svg>
      </div>
      <h1
        className="mt-7 text-[1.75rem] leading-tight font-bold tracking-tight text-navy-900 motion-safe:animate-fade-up sm:text-3xl"
        style={{ animationDelay: "250ms" }}
      >
        {title}
      </h1>
      <p
        className="mt-2 max-w-sm text-navy-900/60 motion-safe:animate-fade-up"
        style={{ animationDelay: "320ms" }}
      >
        {description}
      </p>
      {children && (
        <div
          className="mt-8 w-full motion-safe:animate-fade-up"
          style={{ animationDelay: "400ms" }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
