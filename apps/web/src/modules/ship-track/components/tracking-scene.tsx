import Image from "next/image";
import { MapPin } from "lucide-react";
import { revealDelay } from "@/components/shared";
import { cn } from "@/lib/utils";
import { shipTrackPage } from "../data/ship-track-content";
import { TrackingPreview } from "./tracking-preview";

/*
 * Where the illustration sits around the card, measured from the design
 * (card 458 × 478px at x 877, y 52; image crop 756 × 704 at x 715, y 0), in
 * cqw: 1cqw = 1% of the card's width, so the scene scales with the card.
 * Anchored to the card's bottom (174px of scene below it in the design):
 * a narrow card on a phone is relatively taller, and this keeps the scooter
 * and the route below it in view instead of hidden behind it.
 */
const SCENE = { left: -35.37, bottom: -37.99, width: 165.07 };

/** Fades the illustration's edges into the page. */
const fadeEdges = {
  maskImage:
    "linear-gradient(to right, transparent, #000 8%, #000 94%, transparent), linear-gradient(to bottom, transparent, #000 5%, #000 90%, transparent)",
  maskComposite: "intersect",
} as const;

/**
 * The live tracking card standing on a delivery-route illustration (map,
 * pin, van, scooter, the customer's door), with location chips, a pulse under
 * the pin and radar rings at the door. Used on the home page highlight and
 * the /ship-and-track hero. Render it inside a <Reveal>.
 *
 * On phones the whole scene is shown too: card (20rem) and scene are drawn
 * as on a larger screen, then scaled down together with CSS zoom to fit the
 * width (zoom also shrinks the layout box, so no gap is left below). The
 * chips would be too small at that scale, so they sit above it, full size.
 */
export function TrackingScene({
  className,
  startMs = 300,
}: {
  className?: string;
  /** Delay before the card's entrance (see TrackingPreview). */
  startMs?: number;
}) {
  const { map } = shipTrackPage.hero;

  return (
    <div className={cn("relative mx-auto w-fit sm:w-full sm:max-w-md", className)}>
      {/* Phones: the chips, full size, in a row above the scene. */}
      <div className="absolute -top-12 left-1/2 flex w-max -translate-x-1/2 gap-2 sm:hidden">
        {map.chips.map((chip, index) => (
          <span key={chip.label} className="reveal-pop" style={revealDelay(900 + index * 250)}>
            <span
              className="flex animate-float items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[13px] font-medium whitespace-nowrap text-navy-900 shadow-[0_4px_14px_-4px_rgb(16_44_91/0.18)] ring-1 ring-navy-100 motion-reduce:animate-none"
              style={{ animationDelay: `${index * 1.5}s` }}
            >
              <MapPin className="size-3.5 text-brand-600" strokeWidth={2.25} />
              {chip.label}
            </span>
          </span>
        ))}
      </div>

      {/* Zoom picked so the whole scene (about 1.65 × the card) fits the
          phone; ml shifts the card right because the scene reaches further
          left of it (35%) than right (30%), which centres the scene. */}
      <div className="max-[380px]:[zoom:0.68] max-sm:[zoom:0.74]">
        <div className="@container relative isolate w-80 max-sm:ml-[18px] sm:ml-0 sm:w-full">
          <div
            aria-hidden="true"
            className="reveal-up absolute -z-10"
            style={{
              left: `${SCENE.left}cqw`,
              bottom: `${SCENE.bottom}cqw`,
              width: `${SCENE.width}cqw`,
              ...revealDelay(0),
            }}
          >
            <Image
              src={map.src}
              width={map.width}
              height={map.height}
              alt=""
              loading="eager"
              sizes="(min-width: 1024px) 46rem, 165vw"
              style={fadeEdges}
              className="w-full"
            />

            {/* Pulse on the ground under the map pin. */}
            <span className="absolute top-[46.6%] left-[12.3%] h-[3.2cqw] w-[8cqw] -translate-1/2">
              <span className="absolute inset-0 rounded-[50%] border-2 border-brand-600/60 opacity-0 motion-safe:animate-[radar_2.4s_ease-out_infinite]" />
            </span>

            {/* Radar rings at the customer's door. */}
            <span className="absolute top-[83.4%] left-[85.7%] size-[30cqw] -translate-1/2">
              {[0, 1, 2].map((ring) => (
                <span
                  key={ring}
                  className={cn(
                    "absolute inset-0 rounded-full border-[1.5px] border-brand-600/50",
                    "motion-safe:animate-[radar_3.6s_ease-out_infinite] motion-reduce:opacity-40",
                    ["scale-40", "scale-70", "scale-100"][ring],
                  )}
                  style={{ animationDelay: `${ring * 1.2}s` }}
                />
              ))}
            </span>

            {map.chips.map((chip, index) => (
              <span
                key={chip.label}
                className="reveal-pop absolute hidden sm:block"
                style={{
                  left: `${chip.left}%`,
                  top: `${chip.top}%`,
                  ...revealDelay(900 + index * 250),
                }}
              >
                <span
                  className="flex animate-float items-center gap-[1.4cqw] rounded-[1.6cqw] bg-white px-[2.2cqw] py-[1.5cqw] text-[length:2.95cqw] font-medium whitespace-nowrap text-navy-900 shadow-[0_4px_14px_-4px_rgb(16_44_91/0.18)] ring-1 ring-navy-100 motion-reduce:animate-none"
                  style={{ animationDelay: `${index * 1.5}s` }}
                >
                  <MapPin className="size-[3.1cqw] text-brand-600" strokeWidth={2.25} />
                  {chip.label}
                </span>
              </span>
            ))}
          </div>

          <TrackingPreview startMs={startMs} />
        </div>
      </div>
    </div>
  );
}
