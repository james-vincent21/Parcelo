import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LogoMark } from "@/components/layout";
import { Reveal, revealDelay } from "@/components/shared";
import { Container } from "@/components/ui";
import { isComingSoon } from "@/config/routes";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import {
  serviceFeatures,
  servicePlans,
  servicesContent,
  type ServicePlan,
  type ServiceTier,
} from "../data/services-content";
import { DeliveryTruck } from "./delivery-truck";

/**
 * "Delivery made simple": three illustrated features on a cool-grey band, then
 * three Parcelo service tiers whose cards overlap the band's lower edge.
 *
 * Everything enters as it scrolls into view (see <Reveal>): the heading rises
 * word by word, the illustrations pop in along a dashed lane a van keeps
 * driving, then the cards rise and each tier's colour rule draws in.
 */
export function ServicesSection() {
  return (
    <section aria-labelledby="services-title" className="relative overflow-x-clip">
      <div className="bg-cool-grey pt-16 pb-28 sm:pt-20 sm:pb-32 lg:pt-24 lg:pb-36">
        <Container>
          <Reveal>
            <h2
              id="services-title"
              className="text-center text-3xl font-bold tracking-[-0.025em] text-navy-900 sm:text-4xl lg:text-[2.75rem]"
            >
              <WordReveal text={servicesContent.title} />
            </h2>
            <span
              aria-hidden="true"
              className="reveal-grow mx-auto mt-4 block h-1 w-14 rounded-full bg-brand-600 sm:mt-5"
              style={revealDelay(450)}
            />
          </Reveal>

          <FeatureList />
        </Container>
      </div>

      <Container className="relative -mt-16 pb-20 sm:-mt-20 lg:pb-28">
        <ul className="grid gap-5 md:grid-cols-3 lg:gap-8">
          {servicePlans.map((plan, index) => (
            <li key={plan.tier}>
              <Reveal className="reveal-up h-full" style={revealDelay(index * 130)}>
                <PlanCard plan={plan} ruleDelay={index * 130 + 450} />
              </Reveal>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** Each word rises out of its own clipped line, one after another. */
function WordReveal({ text }: { text: string }) {
  return text.split(" ").map((word, index) => (
    <span
      key={index}
      className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-bottom"
    >
      <span className="reveal-word inline-block" style={revealDelay(index * 70)}>
        {word}
      </span>
      {" "}
    </span>
  ));
}

function FeatureList() {
  return (
    <div className="relative mt-12 sm:mt-14 lg:mt-16">
      {/* Dashed lane linking the three illustrations (md+, one row), with a van
          driving it. It runs between the first and last circle's centres,
          behind them, so the van slips behind each one. overflow-x-clip: the
          van's rail slides a full lane-width right, which would otherwise
          widen the page while it drives; clipped, the van leaves into the
          last circle. */}
      <Reveal
        aria-hidden="true"
        className="reveal-grow absolute top-14 right-[16.67%] left-[16.67%] hidden overflow-x-clip border-t-2 border-dashed border-navy-200 md:block lg:top-16"
        style={revealDelay(200)}
      >
        <span className="reveal-lane absolute inset-x-0 bottom-0" style={revealDelay(1400)}>
          <DeliveryTruck className="absolute bottom-1 left-0 h-5 -translate-x-1/2" />
        </span>
      </Reveal>

      <ul className="relative grid gap-12 md:grid-cols-3 md:gap-8 lg:gap-12">
        {serviceFeatures.map((feature, index) => (
          <li key={feature.title}>
            <Reveal className="mx-auto flex max-w-sm flex-col items-center text-center">
              <div
                className="reveal-pop relative size-28 lg:size-32"
                style={revealDelay(index * 160)}
              >
                {/* Slowly turning dashed ring around the illustration. */}
                <span
                  aria-hidden="true"
                  className="absolute -inset-2 animate-[spin_28s_linear_infinite] rounded-full border-2 border-dashed border-navy-300/70 motion-reduce:animate-none"
                />
                <Image
                  src={feature.image}
                  alt={feature.imageAlt}
                  width={126}
                  height={126}
                  sizes="8rem"
                  className="relative size-full rounded-full bg-white object-cover shadow-card ring-4 ring-white"
                />
              </div>
              <h3
                className="reveal-up mt-6 text-lg font-bold text-navy-900 sm:text-xl lg:mt-7"
                style={revealDelay(index * 160 + 150)}
              >
                {feature.title}
              </h3>
              <p
                className="reveal-up mt-2.5 text-[15px] leading-relaxed text-navy-900/75 lg:text-base"
                style={revealDelay(index * 160 + 250)}
              >
                {feature.description}
              </p>
            </Reveal>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Accent per tier. Amber is too light for white text, so it takes navy. */
const tierStyles: Record<ServiceTier, { rule: string; button: string }> = {
  express: { rule: "bg-tier-express", button: "bg-tier-express text-white" },
  standard: { rule: "bg-tier-standard", button: "bg-tier-standard text-navy-950" },
  onDemand: { rule: "bg-tier-on-demand", button: "bg-tier-on-demand text-white" },
};

/**
 * The whole card is the link. Its "Learn more" pill sits top-right on xl and
 * drops to the bottom on narrower cards, where it wouldn't fit beside the logo
 * (mt-auto lines the pills up across cards of different text lengths).
 */
function PlanCard({ plan, ruleDelay }: { plan: ServicePlan; ruleDelay: number }) {
  const styles = tierStyles[plan.tier];

  return (
    <Link
      href={plan.href}
      className="group flex h-full flex-col rounded-3xl bg-white p-6 shadow-[0_1px_3px_rgb(16_44_91/0.06)] ring-1 ring-navy-200/80 outline-offset-4 transition duration-300 hover:-translate-y-1.5 hover:shadow-card hover:ring-navy-300 focus-visible:outline-2 focus-visible:outline-navy-700 lg:min-h-64 lg:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="flex items-center gap-2 text-[1.7rem] leading-none font-bold tracking-tight text-navy-900">
            <LogoMark className="size-9" />
            {siteConfig.name}
            <span className="sr-only"> {plan.name}</span>
          </h3>
          <div aria-hidden="true" className="mt-2 flex items-center gap-2.5">
            <span
              className={cn("reveal-grow h-1 w-14 rounded-full", styles.rule)}
              style={revealDelay(ruleDelay)}
            />
            <span className="text-base text-navy-900/60">{plan.name}</span>
          </div>
        </div>
        <LearnMore
          soon={isComingSoon(plan.href)}
          className={cn("hidden xl:inline-flex", styles.button)}
        />
      </div>

      <p className="mt-5 mb-6 text-base leading-relaxed text-navy-900/85">{plan.description}</p>

      <LearnMore
        soon={isComingSoon(plan.href)}
        className={cn("mt-auto self-start xl:hidden", styles.button)}
      />
    </Link>
  );
}

/** "Learn more", or "Coming soon" while the page it opens isn't built. */
function LearnMore({ className, soon }: { className?: string; soon: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-[filter] group-hover:brightness-110",
        className,
      )}
    >
      {soon ? "Coming soon" : servicesContent.learnMore}
      <ArrowRight
        className="size-4 transition-transform duration-300 group-hover:translate-x-1"
        aria-hidden="true"
      />
    </span>
  );
}
