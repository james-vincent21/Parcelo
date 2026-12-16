import type { CSSProperties } from "react";
import { BadgeCheck, Navigation, PackageCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { heroContent } from "../data/hero-content";
import { introDelay } from "../lib/motion";
import { DeliveryTruck } from "./delivery-truck";

const icons = [PackageCheck, Navigation, BadgeCheck];

/** Stop animations for stages 2 and 3; stage 1 (Received) is always lit. */
const stopAnimation = ["", "animate-journey-stop-mid", "animate-journey-stop-end"];

/** When the loop starts, in ms after the intro (once the hero has settled). */
const LOOP_START_MS = 2100;

/**
 * Animated parcel journey: the truck drives Received → In transit → Delivered,
 * the red line fills behind it and each stop lights up as it arrives; then it
 * loops. Timings live in globals.css (journey-*). Under reduced motion it shows
 * the finished state: line full, all stops lit, no truck.
 *
 * Layout: three fixed-width stops spread with justify-between. The track runs
 * between the centres of the first and last icons (left-10/right-10 = half of
 * w-20), so 50% of it is exactly the middle icon. Compact from lg, where it
 * shares a row with the Advanced Tracking link (icon 28px, centre at 14px).
 */
export function DeliveryJourney({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  const { label, stages } = heroContent.journey;
  const loop = introDelay(LOOP_START_MS);

  return (
    <div
      role="img"
      aria-label={`${label}: ${stages.join(", then ")}`}
      className={cn(
        "relative rounded-2xl bg-white/75 px-2 pt-7 pb-2.5 shadow-card ring-1 ring-white/70 backdrop-blur-md lg:pt-5 lg:pb-2",
        className,
      )}
      style={style}
    >
      <div className="relative flex justify-between">
        {/* Track: dashed road, with the red progress line over it. */}
        <div
          className="absolute top-4 right-10 left-10 h-0.5 -translate-y-1/2 lg:top-3.5"
          aria-hidden="true"
        >
          <div className="absolute inset-0 border-t-2 border-dashed border-navy-200" />
          <div
            className="absolute inset-0 origin-left animate-journey-progress rounded-full bg-brand-600 motion-reduce:animate-none"
            style={loop}
          />
          {/* Rail the full width of the track; the truck rides its left edge. */}
          <div className="absolute inset-0 animate-journey-truck motion-reduce:hidden" style={loop}>
            <DeliveryTruck className="absolute bottom-4 left-0 h-5 w-auto -translate-x-1/2 lg:bottom-3.5 lg:h-4" />
          </div>
        </div>

        {stages.map((stage, i) => {
          const Icon = icons[i];
          return (
            <div key={stage} className="relative flex w-20 flex-col items-center gap-1.5 lg:gap-1">
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-full border-2 border-brand-600 bg-brand-600 text-white lg:size-7",
                  stopAnimation[i],
                  "motion-reduce:animate-none",
                )}
                style={i > 0 ? loop : undefined}
              >
                <Icon className="size-4 lg:size-3.5" strokeWidth={2.2} />
              </span>
              <span className="text-[11px] font-semibold whitespace-nowrap text-navy-900 sm:text-xs lg:text-[11px]">
                {stage}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
