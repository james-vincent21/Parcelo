import { LogoMark, RegionTag } from "@/components/layout";
import { siteConfig } from "@/config/site";

/**
 * Brand splash shown while the home page loads: the logo and slogan rise in,
 * hold briefly, then the whole screen lifts away to reveal the hero.
 *
 * Pure CSS, so it plays from the first paint of the server-rendered HTML with
 * no JavaScript, and can't flash or wait on hydration. Timeline (globals.css):
 *   0.15s logo rises in · 0.35s slogan · 0.55s red rule draws · 1.9s screen lifts
 * Pair it with INTRO_DURATION on the page so the hero animates as it lifts.
 * Skipped entirely for users who prefer reduced motion.
 */
export function IntroSplash() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-100 flex animate-intro-lift items-center justify-center overflow-hidden bg-night motion-reduce:hidden"
    >
      {/* Soft light behind the logo, so the navy isn't flat (kept dark enough for the mark's navy ribbons to read). */}
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_45%,var(--color-navy-800)_0%,transparent_70%)] opacity-60" />

      <div className="relative flex flex-col items-center px-6 text-center">
        <div
          className="flex animate-intro-rise items-center gap-3 sm:gap-4"
          style={{ animationDelay: "150ms" }}
        >
          <LogoMark className="h-14 w-auto sm:h-20 lg:h-24" />
          <span className="text-5xl font-extrabold tracking-[-0.03em] text-white sm:text-7xl lg:text-8xl">
            {siteConfig.name}
            <RegionTag className="mt-[0.12em] text-[0.3em] text-brand-500" />
          </span>
        </div>

        <span className="mt-5 h-0.5 w-24 origin-center animate-intro-line rounded-full bg-brand-600 sm:mt-6 sm:w-32" />

        <p
          className="mt-4 animate-intro-rise text-xs font-semibold tracking-[0.32em] text-white/75 uppercase sm:mt-5 sm:text-sm"
          style={{ animationDelay: "350ms" }}
        >
          {siteConfig.slogan}
        </p>
      </div>

      {/* Red edge that trails the screen as it lifts. */}
      <span className="absolute inset-x-0 bottom-0 h-1.5 bg-brand-600" />
    </div>
  );
}

/**
 * How long the hero waits for the splash: it starts as the screen is about
 * halfway lifted (lift starts at 1.9s and takes 0.9s).
 */
export const INTRO_DURATION = "2.2s";
