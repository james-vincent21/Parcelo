import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Reveal, revealDelay, SoonBadge } from "@/components/shared";
import { ButtonLink, Container } from "@/components/ui";
import { isComingSoon } from "@/config/routes";
import { cn } from "@/lib/utils";
import {
  shipSteps,
  shipTrackPage,
  trackingFeatures,
  trackingStatuses,
} from "../data/ship-track-content";
import { SectionIntro } from "./section-intro";

/** "How shipping works": four numbered steps joined by a dashed line. */
export function ShippingSteps() {
  const { eyebrow, title, description } = shipTrackPage.steps;

  return (
    <section aria-labelledby="shipping-steps-title" className="py-20 sm:py-24 lg:py-28">
      <Container>
        <Reveal>
          <SectionIntro
            id="shipping-steps-title"
            eyebrow={eyebrow}
            title={title}
            description={description}
          />
        </Reveal>

        <Reveal className="relative mt-14 lg:mt-16">
          {/* Joins the step icons on one row (lg): top-13 = card padding (p-6)
              + half the icon (size-14). */}
          <span
            aria-hidden="true"
            className="reveal-grow absolute top-13 right-[12.5%] left-[12.5%] hidden border-t-2 border-dashed border-navy-200 lg:block"
            style={revealDelay(200)}
          />
          <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {shipSteps.map(({ icon: Icon, title: stepTitle, description: text }, index) => (
              <li
                key={stepTitle}
                className="reveal-up flex flex-col items-center rounded-3xl bg-white p-6 text-center ring-1 ring-navy-100 transition duration-300 hover:-translate-y-1 hover:shadow-card lg:bg-transparent lg:ring-0 lg:hover:translate-y-0 lg:hover:shadow-none"
                style={revealDelay(250 + index * 140)}
              >
                <span className="relative inline-flex size-14 items-center justify-center rounded-2xl bg-navy-900 text-white shadow-lg ring-8 shadow-navy-900/20 ring-white">
                  <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
                  <span className="absolute -top-2 -right-2 inline-flex size-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold">
                    {index + 1}
                  </span>
                </span>
                <h3 className="mt-6 text-lg font-bold text-navy-900">{stepTitle}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-navy-900/65">{text}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </Container>
    </section>
  );
}

/** "Tracking that keeps you in the loop": what tracking shows, on navy. */
export function TrackingFeatures() {
  const { eyebrow, title, description } = shipTrackPage.tracking;

  return (
    <section
      aria-labelledby="tracking-features-title"
      className="relative isolate overflow-hidden bg-navy-900 py-20 text-white sm:py-24 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="absolute -top-40 -left-40 -z-10 size-128 rounded-full bg-navy-700/50 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -right-32 -bottom-48 -z-10 size-112 rounded-full bg-brand-600/20 blur-3xl"
      />

      <Container className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <Reveal>
          <SectionIntro
            id="tracking-features-title"
            eyebrow={eyebrow}
            title={title}
            description={description}
            align="start"
            tone="dark"
          />
        </Reveal>

        <Reveal>
          <ul className="grid gap-4 sm:grid-cols-2">
            {trackingFeatures.map(
              ({ icon: Icon, title: featureTitle, description: text }, index) => (
                <li
                  key={featureTitle}
                  className="reveal-up rounded-3xl bg-white/6 p-6 ring-1 ring-white/12 transition-colors duration-300 hover:bg-white/10"
                  style={revealDelay(index * 110)}
                >
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-600 text-white">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold">{featureTitle}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-white/65">{text}</p>
                </li>
              ),
            )}
          </ul>
        </Reveal>
      </Container>
    </section>
  );
}

/** "Every status, explained": the tracking statuses as a vertical timeline. */
export function StatusGuide() {
  const { eyebrow, title, description } = shipTrackPage.statuses;

  return (
    <section aria-labelledby="status-guide-title" className="py-20 sm:py-24 lg:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        {/* Stays in view beside the list while it scrolls past (lg). */}
        <Reveal className="lg:sticky lg:top-32 lg:self-start">
          <SectionIntro
            id="status-guide-title"
            eyebrow={eyebrow}
            title={title}
            description={description}
            align="start"
          />
        </Reveal>

        <Reveal>
          <ol className="relative">
            <span
              aria-hidden="true"
              className="reveal-grow-y absolute top-4 bottom-4 left-[15px] w-0.5 bg-linear-to-b from-navy-200 via-tier-standard to-brand-600"
              style={revealDelay(150)}
            />
            {trackingStatuses.map((status, index) => (
              <li
                key={status.name}
                className="reveal-up relative flex gap-5 pb-8 last:pb-0"
                style={revealDelay(200 + index * 130)}
              >
                <span className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-navy-100">
                  <span className={cn("size-3 rounded-full", status.tone)} />
                </span>
                <div className="flex-1 rounded-2xl bg-cool-grey p-5 transition-colors hover:bg-navy-100/60">
                  <p className="text-xs font-semibold tracking-wider text-navy-900/45 uppercase">
                    Stage {index + 1}
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-navy-900">{status.name}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-navy-900/65">
                    {status.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>
      </Container>
    </section>
  );
}

/** Questions and answers, as native <details> (no JavaScript needed). */
export function ShipTrackFaq() {
  const { eyebrow, title, items } = shipTrackPage.faq;

  return (
    <section aria-labelledby="faq-title" className="bg-cool-grey py-20 sm:py-24 lg:py-28">
      <Container>
        <Reveal>
          <SectionIntro id="faq-title" eyebrow={eyebrow} title={title} />
        </Reveal>

        <Reveal className="mx-auto mt-12 max-w-3xl">
          <ul className="space-y-3">
            {items.map((item, index) => (
              <li key={item.question} className="reveal-up" style={revealDelay(index * 80)}>
                <details className="group rounded-2xl bg-white ring-1 ring-navy-100 transition-shadow open:shadow-card">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-6 py-5 text-left font-semibold text-navy-900 outline-offset-2 focus-visible:outline-2 focus-visible:outline-navy-500 [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <ChevronDown
                      className="size-5 shrink-0 text-navy-900/50 transition-transform duration-300 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="px-6 pb-6 text-[15px] leading-relaxed text-navy-900/70">
                    <p>{item.answer}</p>
                    {"link" in item && item.link && (
                      <Link
                        href={item.link.href}
                        className="mt-3 inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
                      >
                        {item.link.label}
                        {isComingSoon(item.link.href) ? (
                          <SoonBadge />
                        ) : (
                          <ArrowRight className="size-4" aria-hidden="true" />
                        )}
                      </Link>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </Reveal>
      </Container>
    </section>
  );
}

/** Closing call to action. */
export function ShipTrackCta() {
  const { title, description, primary, secondary } = shipTrackPage.cta;

  return (
    <section aria-labelledby="cta-title" className="py-20 sm:py-24">
      <Container>
        <Reveal
          className={cn(
            "reveal-up relative isolate overflow-hidden rounded-[2rem] bg-navy-900 px-6 py-14 text-center text-white sm:px-12 lg:py-16",
          )}
        >
          <div
            aria-hidden="true"
            className="absolute -top-24 left-1/2 -z-10 size-96 -translate-x-1/2 rounded-full bg-navy-700/70 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 -z-10 h-1.5 bg-brand-600"
          />
          <h2 id="cta-title" className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            {title}
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-base text-white/70 sm:text-lg">{description}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href={primary.href} size="lg" className="group">
              {primary.label}
              <ArrowRight
                className="transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </ButtonLink>
            <ButtonLink href={secondary.href} size="lg" variant="outlineLight">
              {secondary.label}
              {isComingSoon(secondary.href) && <SoonBadge tone="dark" />}
            </ButtonLink>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
