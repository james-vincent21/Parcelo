import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { routes } from "@/config/routes";
import { cn } from "@/lib/utils";

/** The brand mark: a "P" of navy and red ribbons around a forward arrow. */
export const logoMark = { src: "/brand/parcelo-mark.png", width: 281, height: 242 } as const;

/**
 * The mark alone. Size it with size-* (it keeps its proportions inside the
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
 * The logo, linking home: mark plus wordmark. tone="light" for dark
 * backgrounds (white wordmark); withSlogan adds the line under the name.
 */
export function Logo({
  className,
  tone = "dark",
  withSlogan = false,
}: {
  className?: string;
  tone?: "dark" | "light";
  withSlogan?: boolean;
}) {
  return (
    <Link
      href={routes.home}
      aria-label={`${siteConfig.name} home`}
      className={cn("inline-flex items-center gap-2.5 rounded-lg", className)}
    >
      <LogoMark className={withSlogan ? "h-12 w-auto" : "h-10 w-auto"} />
      <span className="flex flex-col">
        <span
          className={cn(
            "text-[1.7rem] leading-none font-bold tracking-tight",
            tone === "light" ? "text-white" : "text-navy-900",
          )}
        >
          {siteConfig.name}
          <RegionTag />
        </span>
        {withSlogan && (
          <span
            className={cn(
              "mt-1.5 text-[0.6rem] leading-none font-semibold tracking-[0.18em] uppercase",
              tone === "light" ? "text-white/60" : "text-navy-900/60",
            )}
          >
            {siteConfig.slogan}
          </span>
        )}
      </span>
    </Link>
  );
}

/** The small "UK" set above the end of the wordmark, like a superscript. */
export function RegionTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "ml-[0.08em] inline-block align-top text-[0.4em] leading-none font-extrabold tracking-wide text-brand-600",
        className,
      )}
    >
      UK
    </span>
  );
}
