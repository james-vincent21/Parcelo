import { ArrowRight } from "lucide-react";
import { PinDrop, Reveal, revealDelay } from "@/components/shared";
import { ButtonLink, Container } from "@/components/ui";
import { shipSteps, shipTrackHighlight } from "../data/ship-track-content";
import { TrackingScene } from "./tracking-scene";

/**
 * Home page highlight for Ship & Track: the four shipping steps on the left,
 * the live tracking scene on the right (same as the /ship-and-track hero),
 * and a link to the full page.
 */
export function ShipTrackHighlight() {
  const { badge, title, description, primaryCta, secondaryCta } = shipTrackHighlight;

  return (
    <section
      aria-labelledby="ship-track-title"
      className="relative overflow-x-clip pt-8 pb-24 sm:pb-28 lg:pt-12 lg:pb-32"
    >
      <Container className="grid items-center gap-16 lg:grid-cols-2 lg:gap-16 xl:gap-24">
        <Reveal>
          <p
            className="reveal-up inline-flex items-end gap-2.5 text-sm font-bold tracking-wide text-navy-900 sm:text-base"
            style={revealDelay(0)}
          >
            <PinDrop />
            <span className="pb-0.5">{badge}</span>
          </p>
          <h2
            id="ship-track-title"
            className="reveal-up mt-5 text-3xl font-bold tracking-tight text-balance text-navy-900 sm:text-4xl lg:text-5xl"
            style={revealDelay(80)}
          >
            {title}
          </h2>
          <p
            className="reveal-up mt-5 max-w-xl text-base leading-relaxed text-navy-900/70 sm:text-lg"
            style={revealDelay(160)}
          >
            {description}
          </p>

          <ol className="relative mt-10 space-y-6">
            {/* Dashed line linking the step numbers, drawn top to bottom. */}
            <span
              aria-hidden="true"
              className="reveal-grow-y absolute top-5 bottom-5 left-5 border-l-2 border-dashed border-navy-200"
              style={revealDelay(300)}
            />
            {shipSteps.map(({ icon: Icon, title: stepTitle, description: text }, index) => (
              <li
                key={stepTitle}
                className="reveal-up relative flex gap-4"
                style={revealDelay(300 + index * 130)}
              >
                <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white ring-4 ring-white">
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="pt-1">
                  <span className="block font-semibold text-navy-900">
                    <span className="mr-1.5 text-brand-600 tabular-nums">0{index + 1}</span>
                    {stepTitle}
                  </span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-navy-900/65">
                    {text}
                  </span>
                </span>
              </li>
            ))}
          </ol>

          <div className="reveal-up mt-10 flex flex-wrap gap-3" style={revealDelay(850)}>
            <ButtonLink href={primaryCta.href} variant="navy" size="lg" className="group">
              {primaryCta.label}
              <ArrowRight
                className="transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </ButtonLink>
            <ButtonLink href={secondaryCta.href} variant="outline" size="lg">
              {secondaryCta.label}
            </ButtonLink>
          </div>
        </Reveal>

        <Reveal className="relative isolate pb-16 lg:pt-4">
          <TrackingScene startMs={150} className="lg:mr-4 xl:mr-8" />
        </Reveal>
      </Container>
    </section>
  );
}
