import { getImageProps } from "next/image";

/**
 * Art-directed background: a portrait photo below lg, the landscape one from lg
 * up. <picture> lets the browser download only the one it will show.
 *
 * Below lg the photo box is shifted up-left (sized in vw, so it scales with the
 * phone) to put Big Ben between the headline and the courier, and the bus under
 * the description, as in the mobile design. That leaves a strip on the right,
 * which a mirrored copy fills: it continues the photo's right edge seamlessly
 * and is mostly hidden behind the courier. Same URL, so it downloads once.
 *
 * From lg the box stops above the service cards so the cards cover only white
 * space and the bus/Parliament band stays visible. Below xl the cards wrap to
 * 2×2 and the section grows, so the box stops higher.
 */
export function HeroBackground() {
  const common = { alt: "", loading: "eager", fetchPriority: "high" } as const;

  const {
    props: { srcSet: desktop },
  } = getImageProps({ ...common, src: "/hero.png", width: 1586, height: 992, sizes: "100vw" });
  const {
    props: { srcSet: mobile, ...img },
  } = getImageProps({
    ...common,
    src: "/mobile-hero.png",
    width: 1024,
    height: 1536,
    sizes: "120vw",
  });

  return (
    <div
      aria-hidden="true"
      className="absolute -top-[36vw] -left-[36vw] -z-30 aspect-2/3 w-[124vw] sm:-top-[30vw] sm:-left-[22vw] sm:w-[110vw] lg:inset-x-0 lg:top-0 lg:bottom-[44%] lg:aspect-auto lg:w-auto xl:bottom-[22%]"
    >
      <picture>
        <source media="(min-width: 1024px)" srcSet={desktop} />
        <source srcSet={mobile} />
        <img {...img} alt="" className="size-full object-cover lg:object-[70%_75%]" />
      </picture>
      <picture className="absolute top-0 left-full size-full -scale-x-100 lg:hidden">
        <source srcSet={mobile} />
        <img {...img} alt="" fetchPriority="low" className="size-full object-cover" />
      </picture>
      <div className="absolute inset-x-0 bottom-0 h-1/5 bg-linear-to-b from-transparent to-white max-lg:right-[-100%]" />
    </div>
  );
}
