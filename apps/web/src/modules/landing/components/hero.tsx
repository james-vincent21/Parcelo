import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { HopBox } from "@/components/shared";
import { Container } from "@/components/ui";
import { cn } from "@/lib/utils";
import { heroContent } from "../data/hero-content";
import { introDelay } from "../lib/motion";
import { TruckRevealLine, WordRise } from "./animated-text";
import { CourierFigure } from "./courier-figure";
import { DeliveryJourney } from "./delivery-journey";
import { HeroBackground } from "./hero-background";
import { HeroDecorations } from "./hero-decorations";
import { ServiceCards } from "./service-cards";
import { TrackingForm } from "./tracking-form";

/** Staggered entrance for the copy column: each block fades up a beat later. */
const fadeUp = "animate-fade-up motion-reduce:animate-none";
const delay = introDelay;

/**
 * Copy-column choreography, in ms after the intro splash (see introDelay).
 * Badge → truck drives line 1 → line 2 → description words → form → journey.
 * Service cards follow at 1700ms (service-cards.tsx).
 */
const TIMING = {
  badge: 0,
  titleLine1: 150,
  titleLine2: 700,
  description: 1150,
  form: 1500,
  journey: 1650,
} as const;

export function Hero() {
  const { badge, titleLead, titleAccent, description, advancedLink } = heroContent;

  return (
    // -mt-20/pt-20: slide the photo up under the translucent h-20 site header.
    <section aria-labelledby="hero-title" className="relative isolate -mt-20 overflow-hidden pt-20">
      <HeroBackground />
      {/* Wash out the photo behind the copy so the text stays readable. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20 bg-linear-to-r from-white/90 from-10% via-white/60 via-45% to-transparent to-70% lg:bg-linear-to-r lg:from-white lg:from-25% lg:via-white/70 lg:via-45% lg:to-transparent lg:to-65%"
      />
      <HeroDecorations />

      <Container className="pb-16 sm:pb-28">
        {/* The courier is positioned against this wrapper: from just below the
            header down past the copy, so the cards overlap his legs. */}
        <div className="relative">
          {/* z-10: on small screens the courier stands right behind the copy. */}
          <div className="relative z-10 pt-6 pb-4 sm:pt-12 sm:pb-8 lg:max-w-[54%] lg:pt-10 lg:pb-6">
            <p
              style={delay(TIMING.badge)}
              className={cn(
                fadeUp,
                "inline-flex items-end gap-2 text-sm font-bold tracking-wide text-navy-900 sm:gap-2.5 sm:text-base",
              )}
            >
              <HopBox />
              <span className="pb-0.5">{badge}</span>
            </p>

            <h1
              id="hero-title"
              className="relative z-10 mt-4 text-[2.65rem] leading-[0.95] font-extrabold tracking-[-0.035em] sm:mt-5 sm:text-7xl lg:text-[5.25rem] xl:text-[6rem]"
            >
              <TruckRevealLine delayMs={TIMING.titleLine1} className="text-navy-900">
                {titleLead}
              </TruckRevealLine>
              <TruckRevealLine delayMs={TIMING.titleLine2} className="text-brand-600">
                {titleAccent}
              </TruckRevealLine>
            </h1>

            {/* Below lg this sits over Parliament in the photo, so it gets full-strength
                navy, medium weight, a white text halo, and a soft blurred white
                patch behind it (::before) that brightens just this area, leaving
                Big Ben untouched. (The h1 is z-10 so the patch can't fade it.) From
                lg the photo behind is already washed out. */}
            <p className="relative isolate mt-4 max-w-[48%] text-[14px] leading-[1.45] font-medium text-navy-900 [text-shadow:0_0_2px_rgb(255_255_255/0.9),0_0_10px_rgb(255_255_255/0.95)] before:absolute before:-inset-x-5 before:-inset-y-4 before:-z-10 before:rounded-[2rem] before:bg-white/75 before:blur-lg sm:mt-5 sm:max-w-[50%] sm:text-xl sm:leading-relaxed lg:max-w-xl lg:font-normal lg:text-navy-900/80 lg:[text-shadow:none] lg:before:hidden">
              <WordRise text={description} delayMs={TIMING.description} />
            </p>

            <div style={delay(TIMING.form)} className={cn(fadeUp, "mt-5 sm:mt-7 lg:mt-6")}>
              <TrackingForm />
              {/* From lg the journey sits beside the link, over the bridge in
                  the photo; below lg it moves under the courier (see below). */}
              <div className="mt-4 sm:mt-5 lg:mt-4 lg:flex lg:items-center lg:gap-8">
                <Link
                  href={advancedLink.href}
                  className="group inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-navy-900 hover:text-brand-600 sm:text-[15px]"
                >
                  {advancedLink.label}
                  <ChevronRight
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                <DeliveryJourney className="hidden max-w-md flex-1 lg:block" />
              </div>
            </div>
          </div>

          <CourierFigure />
        </div>

        {/* Below lg: outside the copy wrapper, so it doesn't push the courier down. */}
        <DeliveryJourney
          className={cn(fadeUp, "z-10 mb-4 sm:mx-auto sm:mb-6 sm:max-w-md lg:hidden")}
          style={delay(TIMING.journey)}
        />

        <ServiceCards className="relative z-10" />
      </Container>
    </section>
  );
}
