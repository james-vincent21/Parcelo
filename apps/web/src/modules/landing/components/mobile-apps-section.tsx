import type { ReactNode } from "react";
import { AppleLogo, GooglePlayLogo, PhoneBuzz, Reveal, revealDelay } from "@/components/shared";
import { Container } from "@/components/ui";
import { cn } from "@/lib/utils";
import { appFeatures, appPreview, appsContent } from "../data/apps-content";
import { AppLoopStyle, IphoneMockup, PixelMockup } from "./phone-mockups";
import { StoreBadges } from "./store-badges";

/**
 * "Mobile apps — coming soon": the Android and iOS apps before launch. Two
 * animated phones on the left (tracking on an iPhone, the rider chat on a
 * Pixel); the pitch and the (not yet live) store badges on the right.
 */
export function MobileAppsSection() {
  return (
    <section
      aria-labelledby="apps-title"
      className="relative isolate overflow-hidden bg-linear-to-b from-cool-grey to-white py-20 sm:py-24 lg:py-28"
    >
      <Container className="grid items-center gap-16 lg:grid-cols-[1fr_1fr] lg:gap-12 xl:gap-20">
        <Reveal className="lg:order-2">
          <p
            className="reveal-up inline-flex items-end gap-2.5 text-sm font-bold tracking-wide text-brand-600 sm:text-base"
            style={revealDelay(0)}
          >
            <PhoneBuzz />
            <span className="pb-0.5">{appsContent.badge}</span>
          </p>
          <h2
            id="apps-title"
            className="reveal-up mt-6 text-[2rem] leading-[1.1] font-bold tracking-tight text-balance text-navy-900 sm:text-5xl lg:text-[2.6rem] xl:text-[2.85rem]"
            style={revealDelay(80)}
          >
            {appsContent.title} <span className="text-brand-600">{appsContent.highlight}</span>
          </h2>
          <p
            className="reveal-up mt-6 max-w-xl text-base leading-relaxed text-navy-900/70 sm:text-lg"
            style={revealDelay(160)}
          >
            {appsContent.description}
          </p>

          <ul className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {appFeatures.map(({ icon: Icon, title, description }, index) => (
              <li
                key={title}
                className="reveal-up flex gap-4"
                style={revealDelay(260 + index * 90)}
              >
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-navy-100">
                  <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[17px] leading-snug font-semibold text-navy-900">
                    {title}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-navy-900/60">
                    {description}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          <div className="reveal-up mt-10" style={revealDelay(640)}>
            <StoreBadges />
            <p className="mt-4 text-sm text-navy-900/55">{appsContent.note}</p>
          </div>
        </Reveal>

        <Reveal className="lg:order-1">
          <AppPhones />
        </Reveal>
      </Container>
    </section>
  );
}

/** The two phones, fanned out over a soft disc, with platform chips. */
function AppPhones() {
  return (
    <div
      role="img"
      aria-label={appPreview.label}
      className="relative mx-auto aspect-[1/1.08] w-full max-w-[32rem]"
    >
      <AppLoopStyle />

      {/* Backdrop: a soft disc and a slowly turning dashed ring */}
      <div
        aria-hidden="true"
        className="reveal-pop absolute inset-[7%] -z-10 rounded-full bg-linear-to-br from-navy-100 via-white to-brand-50"
      />
      <div aria-hidden="true" className="absolute inset-[1%] -z-10">
        <div className="size-full rounded-full border-2 border-dashed border-navy-200/80 motion-safe:animate-[spin_90s_linear_infinite]" />
      </div>

      {/* Pixel behind on the right, iPhone in front on the left */}
      <div className="reveal-up absolute top-[1%] right-[4%] w-[45%]" style={revealDelay(260)}>
        <div className="rotate-6 motion-safe:animate-float" style={{ animationDelay: "-3.5s" }}>
          <PixelMockup className="drop-shadow-[0_28px_32px_rgba(13,25,51,0.28)]" />
        </div>
      </div>
      <div className="reveal-up absolute top-[7%] left-[5%] z-10 w-[46%]" style={revealDelay(100)}>
        <div className="-rotate-6 motion-safe:animate-float">
          <IphoneMockup className="drop-shadow-[0_32px_36px_rgba(13,25,51,0.32)]" />
        </div>
      </div>

      <PlatformChip
        className="top-[3%] left-0"
        delay={700}
        icon={<AppleLogo className="size-4 text-navy-900" />}
        label="iOS"
      />
      <PlatformChip
        className="right-0 bottom-[4%]"
        delay={850}
        icon={<GooglePlayLogo className="size-4" />}
        label="Android"
      />
    </div>
  );
}

function PlatformChip({
  className,
  delay,
  icon,
  label,
}: {
  className: string;
  delay: number;
  icon: ReactNode;
  label: string;
}) {
  return (
    <div className={cn("reveal-pop absolute z-20", className)} style={revealDelay(delay)}>
      <span
        className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-navy-900 shadow-[0_10px_25px_-10px_rgba(13,25,51,0.35)] ring-1 ring-navy-100 motion-safe:animate-float"
        style={{ animationDelay: `${-delay * 3}ms` }}
      >
        {icon}
        {label}
      </span>
    </div>
  );
}
