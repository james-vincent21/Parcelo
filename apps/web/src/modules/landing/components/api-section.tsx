import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { CodeCaret, Reveal, revealDelay, SoonBadge } from "@/components/shared";
import { ButtonLink, Container } from "@/components/ui";
import { cn } from "@/lib/utils";
import { apiContent, apiFeatures, apiFlow } from "../data/api-content";

/**
 * "Parcelo for Business": businesses can connect the Parcelo API to their own
 * store and automate delivery. Copy, features and calls to action on the left;
 * on the right a "How it works" illustration with its captions and stats laid
 * over it as real text (crisp, translatable, and animated in step by step).
 */
export function ApiSection() {
  return (
    <section
      id="business-api"
      aria-labelledby="api-title"
      className="relative isolate overflow-hidden bg-night py-20 text-white sm:py-24 lg:py-28"
    >
      <Backdrop />

      <Container className="grid items-center gap-14 lg:grid-cols-[1fr_1.05fr] lg:gap-12 xl:gap-16">
        <Reveal>
          <p
            className="reveal-up inline-flex items-end gap-2.5 text-sm font-bold tracking-wide text-white sm:text-base"
            style={revealDelay(0)}
          >
            <CodeCaret tone="dark" />
            <span className="pb-0.5">{apiContent.badge}</span>
          </p>
          <h2
            id="api-title"
            className="reveal-up mt-6 text-[2rem] leading-[1.1] font-bold tracking-tight text-balance sm:text-5xl lg:text-[2.6rem] xl:text-[2.85rem]"
            style={revealDelay(80)}
          >
            {apiContent.title}
          </h2>
          <p
            className="reveal-up mt-6 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg"
            style={revealDelay(160)}
          >
            {apiContent.description}
          </p>

          <ul className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2">
            {apiFeatures.map(({ icon: Icon, title, description }, index) => (
              <li
                key={title}
                className="reveal-up flex gap-4"
                style={revealDelay(260 + index * 90)}
              >
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/6 ring-1 ring-white/15">
                  <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[17px] leading-snug font-semibold">{title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-white/60">
                    {description}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          <div className="reveal-up mt-10 flex flex-wrap gap-3" style={revealDelay(640)}>
            <ButtonLink href={apiContent.primaryCta.href} size="lg">
              {apiContent.primaryCta.label}
              <ArrowRight aria-hidden="true" />
            </ButtonLink>
            <ButtonLink href={apiContent.secondaryCta.href} size="lg" variant="outlineLight">
              {apiContent.secondaryCta.label}
              <SoonBadge tone="dark" />
            </ButtonLink>
          </div>
          <p className="reveal-up mt-4 text-sm text-white/55" style={revealDelay(700)}>
            {apiContent.accessNote}
          </p>
        </Reveal>

        <Reveal className="mx-auto w-full max-w-[42rem]">
          <HowItWorks />
        </Reveal>
      </Container>
    </section>
  );
}

/** Night-navy grid (as in the illustration) with soft brand glows. */
function Backdrop() {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.035)_1px,transparent_1px)] bg-size-[42px_42px]" />
      <div className="absolute -top-48 right-[10%] size-160 rounded-full bg-navy-700/25 blur-3xl" />
      <div className="absolute -bottom-56 -left-40 size-136 rounded-full bg-brand-600/20 blur-3xl" />
    </div>
  );
}

/**
 * Fades the illustration's edges into the section, so its rectangle (and its
 * own grid) never shows a seam.
 */
const fadeEdges = {
  maskImage:
    "linear-gradient(to right, transparent, #000 7%, #000 92%, transparent), linear-gradient(to bottom, transparent, #000 4%, #000 92%, transparent)",
  maskComposite: "intersect",
} as const;

/** Caption timing: the image settles first, then the steps in order. */
const STEP_START_MS = 650;
const STEP_GAP_MS = 300;
const STATS_START_MS = STEP_START_MS + 3 * STEP_GAP_MS;

/**
 * The illustration with its captions. From sm the captions sit on the image,
 * sized in container units (cqw) so they scale with it exactly. On phones
 * they'd be too small there, so they're listed below the image instead.
 */
function HowItWorks() {
  const Dev = apiFlow.developers.icon;

  return (
    <div>
      <h3
        className="reveal-up text-center text-xl font-semibold tracking-tight sm:text-2xl"
        style={revealDelay(0)}
      >
        {apiFlow.title}
      </h3>

      <div className="reveal-up mt-4 sm:mt-2" style={revealDelay(150)}>
        <div className="@container relative animate-float motion-reduce:animate-none">
          <Image
            src={apiFlow.image.src}
            width={apiFlow.image.width}
            height={apiFlow.image.height}
            alt={apiFlow.image.alt}
            sizes="(min-width: 1024px) 42rem, 100vw"
            style={fadeEdges}
            className="w-full"
          />

          {apiFlow.steps.map((step, index) => (
            <p
              key={step.label}
              className="reveal-up absolute hidden items-center text-[length:2.07cqw] font-semibold whitespace-nowrap sm:flex"
              style={{
                left: `${step.left}%`,
                top: `${step.top}%`,
                ...revealDelay(STEP_START_MS + index * STEP_GAP_MS),
              }}
            >
              {step.label}
            </p>
          ))}

          <ul className="absolute top-[10%] left-[68.7%] hidden flex-col items-start gap-[1.17cqw] sm:flex">
            {apiFlow.stats.map(({ icon: Icon, label }, index) => (
              <li
                key={label}
                className={cn(chip, "reveal-up")}
                style={revealDelay(STATS_START_MS + index * 120)}
              >
                <Icon className="size-[2.15cqw]" strokeWidth={1.75} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>

          <p
            className={cn(chip, "reveal-up absolute top-[85.9%] left-[8.1%] hidden sm:inline-flex")}
            style={revealDelay(STATS_START_MS + 400)}
          >
            <Dev className="size-[2.15cqw]" strokeWidth={1.75} aria-hidden="true" />
            {apiFlow.developers.label}
          </p>
        </div>
      </div>

      {/* Phones: the same captions, below the image. */}
      <div className="mt-6 sm:hidden">
        <ol className="space-y-3">
          {apiFlow.steps.map((step, index) => (
            <li
              key={step.label}
              className="reveal-up flex items-center gap-3 font-semibold"
              style={revealDelay(STEP_START_MS + index * 150)}
            >
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm">
                {index + 1}
              </span>
              {step.label}
            </li>
          ))}
        </ol>
        <ul className="reveal-up mt-6 flex flex-wrap gap-2" style={revealDelay(1200)}>
          {apiFlow.stats.map(({ icon: Icon, label }) => (
            <li key={label} className={chipMobile}>
              <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
              {label}
            </li>
          ))}
          <li className={chipMobile}>
            <Dev className="size-4" strokeWidth={1.75} aria-hidden="true" />
            {apiFlow.developers.label}
          </li>
        </ul>
      </div>
    </div>
  );
}

/** Glassy pill used over the illustration (sized in cqw, see HowItWorks). */
const chip =
  "inline-flex items-center gap-[1cqw] rounded-full bg-night/80 px-[1.7cqw] py-[0.85cqw] text-[length:1.75cqw] font-medium whitespace-nowrap text-white ring-1 ring-white/20 backdrop-blur-md";

const chipMobile =
  "inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1.5 text-sm text-white/85 ring-1 ring-white/15";
