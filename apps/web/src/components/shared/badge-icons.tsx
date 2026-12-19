import { cn } from "@/lib/utils";

/*
 * Small looping icons that sit beside a section's badge text, each picked to
 * match its section (the hero's hopping parcel lives in ./hop-box). Pure CSS:
 * keyframes in globals.css ("Badge icons"). Still under reduced motion.
 */

const frame = "relative inline-flex h-7 shrink-0 items-end";

/** Ship & Track: a map pin dropping onto its spot, with a ripple where it lands. */
export function PinDrop({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn(frame, "w-7 justify-center", className)}>
      <span className="absolute bottom-0 left-1/2 h-[5px] w-6 -translate-x-1/2 rounded-[50%] border-[1.5px] border-brand-600/70 opacity-0 motion-safe:animate-[pin-ripple_1.8s_ease-out_infinite]" />
      <span className="absolute bottom-[1px] left-1/2 h-[3px] w-3 -translate-x-1/2 rounded-[50%] bg-navy-900/25" />
      <svg
        viewBox="0 0 20 26"
        className="relative mb-[2px] h-[22px] w-auto origin-bottom motion-safe:animate-[pin-drop_1.8s_cubic-bezier(0.34,1.4,0.64,1)_infinite]"
      >
        <path
          d="M10 1C5 1 1.5 4.8 1.5 9.6 1.5 15.8 10 25 10 25s8.5-9.2 8.5-15.4C18.5 4.8 15 1 10 1Z"
          className="fill-brand-600"
        />
        <circle cx="10" cy="9.6" r="3.6" fill="#fff" />
      </svg>
    </span>
  );
}

/** Parcelo for Business (the API): a code tag with a caret typing away. */
export function CodeCaret({
  className,
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  return (
    <span aria-hidden="true" className={cn(frame, "w-10 items-center", className)}>
      <span
        className={cn(
          "inline-flex h-6 items-center gap-[3px] rounded-md px-1.5 font-mono text-[11px] leading-none font-bold",
          dark ? "bg-white/10 text-white ring-1 ring-white/20" : "bg-navy-900 text-white",
        )}
      >
        <span className="text-brand-400">&lt;/&gt;</span>
        <span className="h-3 w-[2px] rounded-full bg-brand-400 motion-safe:animate-[caret-blink_1s_steps(1)_infinite]" />
      </span>
    </span>
  );
}

/** Mobile apps: a phone buzzing as a notification pops up on it. */
export function PhoneBuzz({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn(frame, "w-6 justify-center", className)}>
      <span className="relative mb-[1px] block motion-safe:animate-[phone-buzz_2.4s_ease-in-out_infinite]">
        <svg viewBox="0 0 16 26" className="block h-[24px] w-auto">
          <rect x="1" y="1" width="14" height="24" rx="3.2" className="fill-navy-900" />
          <rect x="2.6" y="3.4" width="10.8" height="17.6" rx="1.4" fill="#fff" />
          <rect x="6" y="22.3" width="4" height="1.1" rx=".55" fill="#fff" fillOpacity=".6" />
          {/* a notification sliding in on the screen */}
          <rect
            x="3.6"
            y="5"
            width="8.8"
            height="3.4"
            rx="1"
            className="fill-brand-600 motion-safe:animate-[phone-toast_2.4s_ease-out_infinite]"
          />
          <rect x="3.6" y="10" width="7" height="1.2" rx=".6" className="fill-navy-200" />
          <rect x="3.6" y="12.6" width="5" height="1.2" rx=".6" className="fill-navy-200" />
        </svg>
        <span className="absolute -top-1 -right-1.5 size-2.5 rounded-full bg-brand-600 ring-2 ring-white motion-safe:animate-[phone-dot_2.4s_cubic-bezier(0.34,1.56,0.64,1)_infinite]" />
      </span>
    </span>
  );
}
