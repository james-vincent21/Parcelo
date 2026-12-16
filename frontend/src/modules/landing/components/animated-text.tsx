import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { introDelay } from "../lib/motion";
import { DeliveryTruck } from "./delivery-truck";

const DRIVE_MS = 1100; // keep equal to the truck-drive / title-wipe duration

/**
 * One headline line revealed by a passing truck.
 *
 * The line is `w-fit`, so the drive spans the text, not the whole column. The
 * text is clipped from the right (title-wipe) while a full-width rail slides
 * 0 → 100% of that same width (truck-drive); the truck sits at the rail's left
 * edge, so its tail is always exactly where the text ends. Once the drive is
 * done the truck rolls on and fades (truck-exit).
 *
 * Clip-path hides nothing from screen readers, so the heading is read in full
 * from the start. Under reduced motion the text is static and the truck hidden.
 */
export function TruckRevealLine({
  children,
  delayMs,
  className,
}: {
  children: ReactNode;
  delayMs: number;
  className?: string;
}) {
  return (
    <span className={cn("relative block w-fit", className)}>
      <span
        className="block animate-title-wipe motion-reduce:animate-none"
        style={introDelay(delayMs)}
      >
        {children}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 animate-truck-drive motion-reduce:hidden"
        style={introDelay(delayMs)}
      >
        <span
          className="absolute bottom-[0.12em] left-0 block animate-truck-exit"
          style={introDelay(delayMs + DRIVE_MS)}
        >
          <DeliveryTruck className="h-[0.42em] w-auto" />
        </span>
      </span>
    </span>
  );
}

/**
 * Text whose words rise one after another, each out of its own clipped box.
 * Words stay inline text with normal spaces, so wrapping, copy-paste and screen
 * readers behave as for a plain paragraph.
 */
export function WordRise({
  text,
  delayMs,
  staggerMs = 28,
}: {
  text: string;
  delayMs: number;
  staggerMs?: number;
}) {
  const words = text.split(" ");
  return (
    <>
      {words.map((word, i) => (
        <span key={i}>
          <span className="-mb-[0.15em] inline-block overflow-hidden pb-[0.15em] align-bottom">
            <span
              className="inline-block animate-word-rise motion-reduce:animate-none"
              style={introDelay(delayMs + i * staggerMs)}
            >
              {word}
            </span>
          </span>
          {i < words.length - 1 && " "}
        </span>
      ))}
    </>
  );
}
