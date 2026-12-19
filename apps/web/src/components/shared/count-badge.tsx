import { cn } from "@/lib/utils";

/** A small red count ("3", "99+") for something new; nothing when it's 0. */
export function CountBadge({
  count,
  label,
  className,
}: {
  count: number;
  /** What's counted, for screen readers: "unread messages". */
  label?: string;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs leading-none font-bold text-white tabular-nums",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
      {label && <span className="sr-only"> {label}</span>}
    </span>
  );
}
