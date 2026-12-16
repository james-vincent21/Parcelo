import Image from "next/image";
import { heroContent } from "../data/hero-content";
import { introDelay } from "../lib/motion";

/**
 * The splash lifts from 1.9s to 2.8s (--intro is 2.2s), so the courier starts
 * rising only once it has fully cleared, and floats once the rise is done.
 */
const RISE_DELAY_MS = 600;
const RISE_MS = 1800;

/**
 * His cut-out ends in a hard edge at the legs, which would show through the
 * gaps between the service cards. This mask fades him out just above the cards'
 * top edge. --cut must equal how far the figure extends under the cards
 * (-bottom-6 below lg, -bottom-20 on lg). It sits on the static wrapper, so the
 * floating image moves inside it and the fade line stays put.
 */
const fadeAboveCards = {
  maskImage:
    "linear-gradient(to bottom, #000 calc(100% - var(--cut) - 2rem), transparent calc(100% - var(--cut)))",
} as const;

/**
 * The courier cut-out. Two nested wrappers so the two animations never fight
 * over `transform`: the outer one rises once on load, the inner one floats
 * forever after the rise has finished.
 *
 * It stands at the right of the copy and extends below it, so the service cards
 * (z-10) overlap his legs and he appears to rise from behind them.
 * - Below lg: height scales with the screen width (vw) and he stands partly off
 *   the right edge, as in the mobile design.
 * - From lg: he spans the wrapper from just below the header to 5rem past the
 *   copy, so his height follows the copy. Width always follows the image ratio.
 */
export function CourierFigure() {
  return (
    <div
      style={fadeAboveCards}
      className="pointer-events-none absolute -right-[10vw] -bottom-6 h-[80vw] w-fit select-none [--cut:1.5rem] sm:right-0 sm:h-[62vw] lg:top-3 lg:-bottom-20 lg:h-auto lg:[--cut:5rem] xl:right-[3%]"
    >
      <div
        className="h-full animate-rise motion-reduce:animate-none"
        style={introDelay(RISE_DELAY_MS)}
      >
        <div
          className="h-full animate-float motion-reduce:animate-none"
          style={introDelay(RISE_DELAY_MS + RISE_MS)}
        >
          <Image
            src="/courier-rider-4k.png"
            alt={heroContent.courierAlt}
            width={1536}
            height={2328}
            loading="eager"
            fetchPriority="high"
            sizes="(min-width: 1280px) 420px, (min-width: 1024px) 370px, (min-width: 640px) 42vw, 54vw"
            className="h-full w-auto"
          />
        </div>
      </div>
    </div>
  );
}
