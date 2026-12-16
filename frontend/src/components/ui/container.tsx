import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Centers content and applies the site's max width and side padding. */
export function Container({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-[88rem] px-5 sm:px-8", className)} {...props} />;
}
