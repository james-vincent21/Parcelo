import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SoonBadge } from "@/components/shared";
import { isComingSoon } from "@/config/routes";
import { cn } from "@/lib/utils";
import { serviceCards, type CardTone } from "../data/hero-content";
import { introDelay } from "../lib/motion";
import { UkOutline } from "./uk-outline";

/**
 * Below lg: a swipeable row, three compact cards in view with the fourth
 * peeking at the edge. lg: a 2×2 grid. xl: one row of four.
 */
/**
 * Colour themes from the brand palette. Light tones are a soft tint fading to
 * white so the text stays navy-on-light; the icon tile and arrow carry the
 * full-strength colour.
 */
const tones: Record<CardTone, { card: string; tile: string; text: string; arrow: string }> = {
  royal: {
    card: "bg-linear-to-br from-navy-200/80 via-navy-100 to-white text-navy-900 ring-1 ring-navy-200/70",
    tile: "bg-navy-700 text-white shadow-md shadow-navy-700/30",
    text: "text-navy-800/75",
    arrow: "bg-navy-700 text-white",
  },
  navy: {
    card: "bg-linear-to-br from-navy-700 via-navy-900 to-navy-950 text-white",
    tile: "bg-white/12 text-white ring-1 ring-white/20",
    text: "text-white/85",
    arrow: "bg-white text-navy-900",
  },
  red: {
    card: "bg-linear-to-br from-brand-100 via-brand-50 to-white text-navy-900 ring-1 ring-brand-200/70",
    tile: "bg-brand-600 text-white shadow-md shadow-brand-600/30",
    text: "text-navy-800/75",
    arrow: "bg-brand-600 text-white",
  },
  grey: {
    card: "bg-linear-to-br from-cool-grey via-cool-grey to-white text-navy-900 ring-1 ring-navy-200/70",
    tile: "bg-navy-900 text-white shadow-md shadow-navy-900/25",
    text: "text-navy-800/75",
    arrow: "bg-navy-900 text-white",
  },
};

export function ServiceCards({ className }: { className?: string }) {
  return (
    <ul
      className={cn(
        // The row bleeds to the screen edge: -mx/px match Container's px-5 sm:px-8.
        "-mx-5 flex snap-x snap-mandatory scroll-px-5 [scrollbar-width:none] gap-2.5 overflow-x-auto px-5 pt-1 pb-3 sm:-mx-8 sm:scroll-px-8 sm:gap-4 sm:px-8 [&::-webkit-scrollbar]:hidden",
        "lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-6 lg:overflow-visible lg:p-0 xl:grid-cols-[1fr_1.4fr_1.15fr_1fr]",
        className,
      )}
    >
      {serviceCards.map(({ icon: Icon, title, description, href, tone, featured }, index) => (
        <li
          key={title}
          className={cn(
            "shrink-0 animate-fade-up snap-start motion-reduce:animate-none lg:w-auto",
            featured ? "w-[36%]" : "w-[30%]",
          )}
          style={introDelay(1700 + index * 110)}
        >
          <Link
            href={href}
            className={cn(
              "group relative isolate flex h-full flex-col overflow-hidden rounded-2xl p-2.5 shadow-card transition duration-300 hover:-translate-y-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-500 sm:rounded-3xl sm:p-5 lg:min-h-56 lg:rounded-[1.75rem] lg:p-7",
              tones[tone].card,
            )}
          >
            {isComingSoon(href) && (
              <SoonBadge className="absolute top-2 right-2 sm:top-4 sm:right-4 lg:top-5 lg:right-5" />
            )}
            {featured && (
              <UkOutline className="absolute -right-2 -bottom-4 -z-10 h-[115%] text-white/8" />
            )}

            <span
              className={cn(
                "inline-flex size-9 items-center justify-center rounded-xl sm:size-12 sm:rounded-2xl",
                tones[tone].tile,
              )}
            >
              <Icon className="size-5 sm:size-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2 className="mt-2 text-[12px] leading-tight font-bold tracking-tight sm:mt-4 sm:text-base lg:mt-5 lg:text-xl">
              {title}
            </h2>
            <p
              className={cn(
                "mt-1 max-w-64 text-[11px] leading-snug sm:mt-1.5 sm:text-[13px] lg:text-[15px]",
                tones[tone].text,
              )}
            >
              {description}
            </p>

            <span
              aria-hidden="true"
              className={cn(
                "mt-auto inline-flex size-7 shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:translate-x-1 sm:size-9 lg:size-11",
                featured ? "self-end" : "self-center",
                tones[tone].arrow,
              )}
            >
              <ArrowRight className="size-3.5 sm:size-4 lg:size-5" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
