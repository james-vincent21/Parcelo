import { revealDelay } from "@/components/shared";
import { cn } from "@/lib/utils";

/**
 * Eyebrow, heading and lead paragraph that open a section. Uses reveal-up, so
 * render it inside a <Reveal>.
 */
export function SectionIntro({
  id,
  eyebrow,
  title,
  description,
  align = "center",
  tone = "light",
  className,
}: {
  /** Heading id, for the section's aria-labelledby. */
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  align?: "center" | "start";
  /** "dark" when the section background is navy. */
  tone?: "light" | "dark";
  className?: string;
}) {
  const dark = tone === "dark";

  return (
    <div className={cn(align === "center" && "mx-auto max-w-2xl text-center", className)}>
      <p
        className={cn(
          "reveal-up text-sm font-bold tracking-[0.18em] uppercase",
          dark ? "text-brand-300" : "text-brand-600",
        )}
      >
        {eyebrow}
      </p>
      <h2
        id={id}
        className={cn(
          "reveal-up mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl",
          dark ? "text-white" : "text-navy-900",
        )}
        style={revealDelay(80)}
      >
        {title}
      </h2>
      {description && (
        <p
          className={cn(
            "reveal-up mt-4 text-base leading-relaxed sm:text-lg",
            dark ? "text-white/70" : "text-navy-900/65",
          )}
          style={revealDelay(160)}
        >
          {description}
        </p>
      )}
    </div>
  );
}
