import { cn } from "@/lib/utils";

/**
 * A little parcel hopping along: it bounces, squashes as it lands, its shadow
 * shrinks while it's in the air, and speed lines trail behind it. Pure CSS
 * (keyframes in globals.css: box-hop, box-shadow, box-speed); still under
 * reduced motion.
 */
export function HopBox({
  className,
  tone = "light",
}: {
  className?: string;
  /** "dark" for dark backgrounds: a lighter shadow. */
  tone?: "light" | "dark";
}) {
  return (
    <span aria-hidden="true" className={cn("relative inline-flex h-7 w-10 shrink-0", className)}>
      {/* Speed lines */}
      <span className="absolute top-[38%] left-0 flex flex-col gap-[3px]">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="block h-[2px] rounded-full bg-brand-600/70 opacity-0 motion-safe:animate-[box-speed_0.9s_ease-out_infinite]"
            style={{
              width: `${10 - i * 3}px`,
              marginLeft: `${i * 2}px`,
              animationDelay: `${i * 0.15}s`,
            }}
          />
        ))}
      </span>

      {/* Shadow */}
      <span
        className={cn(
          "absolute right-[3px] bottom-0 h-[3px] w-6 rounded-[50%] motion-safe:animate-[box-shadow_0.9s_ease-in-out_infinite]",
          tone === "dark" ? "bg-white/30" : "bg-navy-900/25",
        )}
      />

      {/* The box */}
      <span className="absolute right-[3px] bottom-[3px] block w-6 origin-bottom motion-safe:animate-[box-hop_0.9s_ease-in-out_infinite]">
        <svg viewBox="0 0 24 22" className="block h-auto w-full">
          {/* top, front, side */}
          <path d="M2 6.5 12 2l10 4.5-10 4.5Z" fill="#e3ad72" />
          <path d="M2 6.5 12 11v10L2 16.5Z" fill="#c98a4b" />
          <path d="M22 6.5 12 11v10l10-4.5Z" fill="#b0743a" />
          {/* tape */}
          <path d="M6.6 4.4 16.6 8.9v3.3L6.6 7.7Z" className="fill-brand-600" />
          <path d="M16.6 8.9 17.4 8.5" stroke="#fff" strokeOpacity=".5" strokeWidth=".6" />
          {/* label */}
          <path d="M4.2 11.2 8.6 13.2v2.6L4.2 13.8Z" fill="#fff" fillOpacity=".85" />
          {/* edges */}
          <path
            d="M2 6.5 12 2l10 4.5v10L12 21 2 16.5Zm0 0L12 11l10-4.5M12 11v10"
            fill="none"
            stroke="#7a4a1f"
            strokeOpacity=".45"
            strokeWidth=".7"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
}
