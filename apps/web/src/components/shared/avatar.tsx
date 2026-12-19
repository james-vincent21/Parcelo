import Image from "next/image";
import { cn } from "@/lib/utils";

/** "Jane Smith" → "JS"; one word → its first letter. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts.at(-1)] : parts.slice(0, 1);
  return letters.map((part) => part?.[0]?.toUpperCase() ?? "").join("") || "P";
}

/**
 * The person's photo (from their Google account) or, without one, their
 * initials on a Parcelo gradient.
 */
export function Avatar({
  name,
  image,
  size,
  className,
}: {
  name: string;
  image: string | null | undefined;
  /** Rendered size in px, for the image request. */
  size: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-linear-to-br from-brand-500 to-navy-800 font-bold text-white",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {image ? (
        <Image
          src={image}
          alt=""
          width={size}
          height={size}
          sizes={`${size}px`}
          className="size-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span aria-hidden="true">{initialsOf(name)}</span>
      )}
    </span>
  );
}
