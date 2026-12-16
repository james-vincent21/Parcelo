import type { CSSProperties } from "react";
import {
  ApiSection,
  Hero,
  INTRO_DURATION,
  IntroSplash,
  MobileAppsSection,
  ServicesSection,
} from "@/modules/landing";
import { ShipTrackHighlight } from "@/modules/ship-track";

/** Route files stay thin: they compose modules, they don't hold UI or logic. */
export default function HomePage() {
  return (
    <>
      <IntroSplash />
      {/* --intro delays the hero's entrance until the splash lifts. (Under
          reduced motion both are off, so the delay has no effect.) */}
      <main id="main" className="flex-1" style={{ "--intro": INTRO_DURATION } as CSSProperties}>
        <Hero />
        <ServicesSection />
        <ShipTrackHighlight />
        <ApiSection />
        <MobileAppsSection />
      </main>
    </>
  );
}
