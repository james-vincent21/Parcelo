import Link from "next/link";
import type { Route } from "next";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-500 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

const variants = {
  primary: "bg-brand-600 text-white shadow-sm shadow-brand-900/20 hover:bg-brand-700",
  outline:
    "border-[1.5px] border-navy-900 bg-white/70 text-navy-900 hover:bg-navy-900 hover:text-white",
  navy: "bg-navy-900 text-white hover:bg-navy-800",
  /* Outline for dark (navy) backgrounds. */
  outlineLight:
    "border-[1.5px] border-white/35 text-white hover:border-white hover:bg-white hover:text-navy-900",
  ghost: "text-navy-900 hover:bg-navy-50",
} as const;

const sizes = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-6 text-[15px]",
  lg: "h-12 px-6 text-base",
} as const;

type VariantProps = {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
};

export function buttonVariants({ variant = "primary", size = "md" }: VariantProps = {}) {
  return cn(base, variants[variant], sizes[size]);
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & VariantProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "href"> &
  VariantProps & {
    /** Type-checked against the app's real routes (typedRoutes). */
    href: Route;
  };

/** A link styled as a button. */
export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
