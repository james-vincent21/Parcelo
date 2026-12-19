"use client";

import { useEffect, useRef } from "react";
import { Check, Package, Radar, Truck, X } from "lucide-react";
import type { Parcel } from "@parcelo/shared";

/**
 * Shown for a few seconds after a booking: the parcel drops into the van,
 * the van drives off, and the tracking code appears while the nearest rider
 * is found. Respects reduced motion (everything shows at once).
 */
export function BookingSent({ parcel, onDone }: { parcel: Parcel; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), 4200);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && done.current();
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 grid place-items-center bg-navy-950/70 p-4 backdrop-blur-sm motion-safe:animate-fade-up"
      onClick={onDone}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-[2rem] bg-white p-8 text-center shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onDone}
          aria-label="Close"
          className="absolute top-4 right-4 rounded-full p-2 text-navy-900/40 hover:bg-cool-grey"
        >
          <X className="size-5" />
        </button>

        {/* The scene */}
        <div aria-hidden="true" className="relative mx-auto h-36 w-full overflow-hidden">
          <div className="absolute inset-x-0 bottom-5 h-1 rounded-full bg-[repeating-linear-gradient(90deg,var(--color-navy-900)_0_24px,transparent_24px_48px)] opacity-15 motion-safe:animate-road" />
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 motion-safe:animate-van-go">
            <div className="relative">
              <Truck className="size-24 text-brand-600" strokeWidth={1.5} />
              <span className="absolute top-3 left-4 inline-flex size-9 items-center justify-center rounded-lg bg-amber-400 text-navy-900 shadow motion-safe:animate-parcel-drop">
                <Package className="size-5" />
              </span>
            </div>
          </div>
          <span className="absolute inset-0 grid place-items-center motion-safe:animate-sent-reveal">
            <span className="relative inline-flex size-20 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/40 motion-reduce:hidden">
              <span className="absolute inset-0 rounded-full bg-emerald-400 motion-safe:animate-ping-once" />
              <Check className="relative size-10" strokeWidth={3} />
            </span>
          </span>
        </div>

        <div className="motion-safe:animate-sent-reveal">
          <h2 className="mt-2 text-2xl font-bold text-navy-900">Parcel booked!</h2>
          <p className="mt-1 text-navy-900/60">Your tracking code</p>
          <p className="mt-1 font-mono text-3xl font-bold tracking-wider text-navy-900">
            {parcel.trackingCode}
          </p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700">
            <Radar className="size-4 motion-safe:animate-spin" aria-hidden="true" />
            Finding the nearest rider…
          </p>
          {parcel.deliveryOtp && (
            <p className="mt-4 text-sm text-navy-900/60">
              Give the receiver this delivery code:{" "}
              <span className="font-mono font-bold text-navy-900">{parcel.deliveryOtp}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
