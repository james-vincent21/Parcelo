import { Check, Clock, MessageCircle, Phone } from "lucide-react";
import { revealDelay } from "@/components/shared";
import { cn } from "@/lib/utils";
import { trackingExample, trackingStatuses } from "../data/ship-track-content";
import { kf, loop, trackingLoopCss } from "../lib/tracking-loop";

const LAST = trackingStatuses.length - 1;
const loopCss = trackingLoopCss(trackingStatuses.length, trackingExample.messageAtStatus);

/**
 * An example tracking screen that plays like a live one: the parcel moves
 * through every status on a loop. The pill and the timeline update, the red
 * line advances, the rider's message arrives in transit, and the ETA turns
 * into the delivery time at the end. (Keyframes: lib/tracking-loop.ts.)
 *
 * Every element's static styles show one moment, the parcel in transit, which
 * is what you see with reduced motion. The loop overrides them with motion.
 *
 * Pure illustration: one role="img" with a text description, so its buttons
 * are drawn, not real. Render it inside a <Reveal>: the card rises in first
 * (reveal-*), and the loop starts once it's in view.
 */
export function TrackingPreview({
  className,
  startMs = 0,
}: {
  className?: string;
  /** Delay before the card starts its entrance. */
  startMs?: number;
}) {
  const { code, currentStatus, times, eta, deliveredAt, rider, message } = trackingExample;
  const current = trackingStatuses[currentStatus];
  const at = (ms: number) => revealDelay(startMs + ms);

  return (
    <div
      role="img"
      aria-label={`Example tracking screen: parcel ${code} is ${current.name.toLowerCase()}, with ${rider.name} as the rider, whom you can call or message.`}
      className={cn("relative mx-auto w-full max-w-md", className)}
    >
      {/* React hoists this into <head> once, however many previews render. */}
      <style href="parcelo-tracking-loop" precedence="default">
        {loopCss}
      </style>

      <div
        className="reveal-up rounded-[2rem] bg-white p-5 shadow-card ring-1 ring-navy-100 sm:p-7"
        style={at(0)}
      >
        {/* Tracking number and current status (one pill per status, stacked
            in one grid cell, shown in turn). */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-navy-900/50 uppercase">
              Tracking number
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-navy-900">{code}</p>
          </div>
          <span className="grid shrink-0 justify-items-end">
            {trackingStatuses.map((status, index) => (
              <span
                key={status.name}
                className={cn(
                  "track-anim col-start-1 row-start-1 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap",
                  index === LAST
                    ? "bg-brand-50 text-brand-700"
                    : "bg-tier-standard/15 text-navy-900",
                  index !== currentStatus && "opacity-0",
                )}
                style={loop(kf.current(index))}
              >
                <span className="relative flex size-2">
                  {index < LAST && (
                    <span
                      className={cn(
                        "absolute inset-0 animate-ping rounded-full motion-reduce:hidden",
                        status.tone,
                      )}
                    />
                  )}
                  <span className={cn("relative size-2 rounded-full", status.tone)} />
                </span>
                {status.name}
              </span>
            ))}
          </span>
        </div>

        {/* ETA, swapped for the delivery time once delivered. */}
        <div className="mt-5 grid rounded-2xl bg-cool-grey px-4 py-3 text-sm">
          <span
            className="track-anim col-start-1 row-start-1 flex items-center gap-3"
            style={loop(kf.beforeDelivery)}
          >
            <Clock className="size-5 text-navy-700" strokeWidth={1.75} />
            {/* Hidden on a narrow card (phones), so the time stays on one line. */}
            <span className="text-navy-900/65 @max-sm:hidden">Estimated delivery</span>
            <span className="ml-auto font-semibold text-navy-900">{eta}</span>
          </span>
          <span
            className="track-anim col-start-1 row-start-1 flex items-center gap-3 opacity-0"
            style={loop(kf.afterDelivery)}
          >
            <Check className="size-5 text-brand-600" strokeWidth={2.5} />
            <span className="text-navy-900/65 @max-sm:hidden">Delivered</span>
            <span className="ml-auto font-semibold text-navy-900">{deliveredAt}</span>
          </span>
        </div>

        {/* Timeline. Rows are a fixed h-6 so the rail runs from the first dot's
            centre (top-3) to the last's (bottom-3); the red line scales down it. */}
        <ol className="relative mt-6 space-y-4">
          <span className="absolute top-3 bottom-3 left-[11px] w-0.5 rounded-full bg-navy-100">
            <span
              className="track-anim absolute inset-0 origin-top rounded-full bg-brand-600"
              style={{ transform: `scaleY(${currentStatus / LAST})`, ...loop(kf.progress) }}
            />
          </span>
          {trackingStatuses.map((status, index) => {
            const reached = index <= currentStatus;
            return (
              <li
                key={status.name}
                className="reveal-up relative flex h-6 items-center gap-3"
                style={at(300 + index * 120)}
              >
                {/* Dot: grey ring, with the "current" and "done" looks on top,
                    each faded in at its moment. */}
                <span className="relative inline-flex size-6 shrink-0 rounded-full bg-white ring-2 ring-navy-100">
                  {index < LAST && (
                    <span
                      className={cn(
                        "track-anim absolute inset-0 inline-flex items-center justify-center rounded-full bg-white ring-2 ring-tier-standard",
                        index !== currentStatus && "opacity-0",
                      )}
                      style={loop(kf.current(index))}
                    >
                      <span className="size-2.5 rounded-full bg-tier-standard" />
                    </span>
                  )}
                  <span
                    className={cn(
                      "track-anim absolute inset-0 inline-flex items-center justify-center rounded-full bg-brand-600 text-white",
                      index >= currentStatus && "opacity-0",
                    )}
                    style={loop(kf.done(index))}
                  >
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                </span>
                <span
                  className={cn(
                    "track-anim text-[15px] font-semibold text-navy-900",
                    !reached && "opacity-40",
                  )}
                  style={loop(kf.reached(index), 0.4)}
                >
                  {status.name}
                </span>
                <span
                  className={cn(
                    "track-anim ml-auto text-sm text-navy-900/50 tabular-nums",
                    !reached && "opacity-0",
                  )}
                  style={loop(kf.reached(index))}
                >
                  {times[index]}
                </span>
              </li>
            );
          })}
        </ol>

        {/* Rider */}
        <div
          className="reveal-up mt-6 flex items-center gap-3 rounded-2xl p-3 ring-1 ring-navy-100"
          style={at(1000)}
        >
          {/* Dimmed until a rider is assigned (status 1). */}
          <span
            className="track-anim flex flex-1 items-center gap-3"
            style={loop(kf.reached(1), 0.35)}
          >
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-lg font-bold text-white">
              {rider.initials}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-navy-900">{rider.name}</span>
              <span className="block truncate text-sm text-navy-900/55">{rider.role}</span>
            </span>
            <span className="ml-auto flex gap-2">
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-cool-grey text-navy-900">
                <Phone className="size-[18px]" strokeWidth={1.75} />
              </span>
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-brand-600 text-white">
                <MessageCircle className="size-[18px]" strokeWidth={1.75} />
              </span>
            </span>
          </span>
        </div>
      </div>

      {/* The rider's chat message, below the card's corner (clear of the call
          and chat buttons). Callers leave room for it: pb-16. Outer: entrance;
          inner: arrives in transit on every loop. */}
      <div className="reveal-pop absolute -right-2 -bottom-16 sm:-right-8" style={at(1300)}>
        <p
          className="track-anim max-w-[15rem] rounded-2xl rounded-br-md bg-navy-900 px-4 py-3 text-sm text-white shadow-card"
          style={loop(kf.message)}
        >
          <span className="mb-0.5 block text-xs text-white/55">{rider.name} · now</span>
          {message}
        </p>
      </div>
    </div>
  );
}
