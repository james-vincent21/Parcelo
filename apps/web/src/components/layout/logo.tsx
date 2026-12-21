import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { routes } from "@/config/routes";
import { cn } from "@/lib/utils";

/** The brand emblem: a Parcelo courier handing over a parcel, in a navy and red ring. */
export const logoMark = { src: "/brand/parcelo-emblem.png", width: 431, height: 339 } as const;

/** The full logo: the emblem, the "Parcelo" wordmark, the red ".uk" badge and the arrow. */
export const logoFull = {
  dark: { src: "/brand/parcelo-logo.png", width: 900, height: 269 },
  /** White wordmark, for dark backgrounds. */
  light: { src: "/brand/parcelo-logo-light.png", width: 900, height: 269 },
} as const;

/**
 * The emblem alone. Size it with size-* (it keeps its proportions inside the
 * box) or with h-* and w-auto.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src={logoMark.src}
      width={logoMark.width}
      height={logoMark.height}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn("size-10 object-contain select-none", className)}
    />
  );
}

/**
 * The full logo as a picture, not a link. tone="light" for dark backgrounds.
 * Size it with h-* and w-auto.
 */
export function LogoImage({
  className,
  tone = "dark",
  priority = false,
  decorative = false,
}: {
  className?: string;
  tone?: "dark" | "light";
  priority?: boolean;
  /** True where the name is already said nearby, e.g. in a link's label. */
  decorative?: boolean;
}) {
  const image = logoFull[tone];
  return (
    <Image
      src={image.src}
      width={image.width}
      height={image.height}
      alt={decorative ? "" : `${siteConfig.name} UK`}
      aria-hidden={decorative || undefined}
      priority={priority}
      draggable={false}
      className={cn("h-12 w-auto select-none", className)}
    />
  );
}

/**
 * The logo, linking home. tone="light" for dark backgrounds (white
 * wordmark); withSlogan adds the line under it.
 */
export function Logo({
  className,
  imageClassName,
  tone = "dark",
  withSlogan = false,
}: {
  className?: string;
  /** Sizes the picture (h-* w-auto), in place of the default height. */
  imageClassName?: string;
  tone?: "dark" | "light";
  withSlogan?: boolean;
}) {
  return (
    <Link
      href={routes.home}
      aria-label={`${siteConfig.name} home`}
      className={cn("inline-flex flex-col items-start rounded-lg", className)}
    >
      <LogoImage
        tone={tone}
        decorative
        priority={!withSlogan}
        className={imageClassName ?? (withSlogan ? "h-16 w-auto" : "h-13 w-auto sm:h-14 lg:h-16")}
      />
      {withSlogan && (
        <span
          className={cn(
            "mt-2 pl-1 text-[0.6rem] leading-none font-semibold tracking-[0.18em] uppercase",
            tone === "light" ? "text-white/60" : "text-navy-900/60",
          )}
        >
          {siteConfig.slogan}
        </span>
      )}
    </Link>
  );
}
