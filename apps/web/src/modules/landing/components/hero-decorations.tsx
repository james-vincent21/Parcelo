/** Brand swooshes layered over the background photo. Purely decorative. */
export function HeroDecorations() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      {/* Red arc, top right */}
      <svg
        viewBox="0 0 200 200"
        className="absolute top-[16%] right-0 hidden w-36 text-brand-600 lg:block xl:w-44"
      >
        <path fill="currentColor" d="M200 0C128 26 70 86 38 168c50-66 104-108 162-128z" />
      </svg>
      {/* Red swoosh, bottom left */}
      <svg
        viewBox="0 0 400 100"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-14 w-[45%] text-brand-600 sm:h-20 lg:w-[28%]"
      >
        <path fill="currentColor" d="M0 18c140-8 270 30 400 82H0z" />
      </svg>
      {/* Navy swoosh, bottom right */}
      <svg
        viewBox="0 0 400 100"
        preserveAspectRatio="none"
        className="absolute right-0 bottom-0 h-14 w-[45%] text-navy-900 sm:h-20 lg:w-[30%]"
      >
        <path fill="currentColor" d="M0 100C140 50 270 14 400 4v96z" />
      </svg>
    </div>
  );
}
