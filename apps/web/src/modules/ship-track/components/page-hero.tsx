import Form from "next/form";
import Link from "next/link";
import { Check, ChevronRight, Search } from "lucide-react";
import type { CSSProperties } from "react";
import { Reveal } from "@/components/shared";
import { Container } from "@/components/ui";
import { routes } from "@/config/routes";
import { shipTrackPage } from "../data/ship-track-content";
import { TrackingScene } from "./tracking-scene";

const fadeUp = "animate-fade-up motion-reduce:animate-none";
const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

/**
 * Top of /ship-and-track. It's in view on load, so the copy animates with
 * plain CSS (no wait for JavaScript); the preview uses <Reveal> like the
 * sections below.
 */
export function PageHero() {
  const { badge, title, description, highlights, tracking } = shipTrackPage.hero;

  return (
    <section
      aria-labelledby="page-title"
      className="relative isolate overflow-hidden bg-linear-to-b from-cool-grey to-white pt-8 pb-24 sm:pt-12 lg:pb-28"
    >
      {/* Faint grid fading out to the right, and a soft red glow. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgb(16_44_91/0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(16_44_91/0.05)_1px,transparent_1px)] mask-[radial-gradient(60%_70%_at_75%_40%,#000,transparent)] bg-size-[44px_44px]"
      />
      <div
        aria-hidden="true"
        className="absolute -top-32 -right-32 -z-10 size-120 rounded-full bg-brand-100/60 blur-3xl"
      />

      <Container className="grid items-center gap-16 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <div>
          <nav aria-label="Breadcrumb" className={fadeUp} style={delay(0)}>
            <ol className="flex items-center gap-1.5 text-sm text-navy-900/55">
              <li>
                <Link href={routes.home} className="hover:text-brand-600">
                  Home
                </Link>
              </li>
              <ChevronRight className="size-4" aria-hidden="true" />
              <li aria-current="page" className="font-medium text-navy-900">
                {badge}
              </li>
            </ol>
          </nav>

          <h1
            id="page-title"
            className="mt-6 text-[2.6rem] leading-[1.02] font-extrabold tracking-[-0.035em] text-navy-900 sm:text-6xl lg:text-[4.25rem]"
          >
            {title.split(" ").map((word, index) => (
              <span
                key={index}
                className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-bottom"
              >
                <span
                  className="inline-block animate-word-rise motion-reduce:animate-none"
                  style={delay(100 + index * 60)}
                >
                  {word}
                </span>
                {" "}
              </span>
            ))}
          </h1>
          <p
            className={`${fadeUp} mt-6 max-w-xl text-base leading-relaxed text-navy-900/70 sm:text-lg`}
            style={delay(500)}
          >
            {description}
          </p>

          <Form
            action={routes.track}
            className={`${fadeUp} mt-8 flex w-full max-w-lg items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-card ring-1 ring-navy-100 transition-shadow focus-within:ring-2 focus-within:ring-navy-300`}
            style={delay(650)}
          >
            <Search className="size-5 shrink-0 text-navy-900/60" aria-hidden="true" />
            <label htmlFor="page-tracking-code" className="sr-only">
              {tracking.label}
            </label>
            <input
              id="page-tracking-code"
              name="code"
              type="text"
              required
              autoComplete="off"
              spellCheck={false}
              placeholder={tracking.placeholder}
              className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] text-navy-900 outline-none placeholder:text-navy-900/45"
            />
            <button
              type="submit"
              className="h-11 shrink-0 rounded-full bg-brand-600 px-5 font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-500 sm:px-7"
            >
              {tracking.submitLabel}
            </button>
          </Form>

          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-3">
            {highlights.map((item, index) => (
              <li
                key={item}
                className={`${fadeUp} flex items-center gap-2 text-[15px] font-medium text-navy-900`}
                style={delay(800 + index * 90)}
              >
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-brand-600 text-white">
                  <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <Reveal className="relative isolate pb-16 lg:pt-4">
          <TrackingScene className="lg:mr-6 xl:mr-10" />
        </Reveal>
      </Container>
    </section>
  );
}
