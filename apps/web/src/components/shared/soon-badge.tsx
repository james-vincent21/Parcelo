import { cn } from "@/lib/utils";

/** "Soon" beside a link to a page that isn't built yet (see isComingSoon). */
export function SoonBadge({
  tone = "light",
  long = false,
  className,
}: {
  tone?: "light" | "dark";
  /** "Coming soon" instead of "Soon", where there's room. */
  long?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-wide whitespace-nowrap uppercase",
        tone === "light" ? "bg-amber-100 text-amber-800" : "bg-amber-400/15 text-amber-300",
        className,
      )}
    >
      {long ? "Coming soon" : "Soon"}
    </span>
  );
}
