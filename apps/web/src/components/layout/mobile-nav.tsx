"use client";

import Link from "next/link";
import { useEffect, useId, useState, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import type { NavItem } from "@/config/navigation";

import { CountBadge, SoonBadge } from "@/components/shared";
import { isComingSoon } from "@/config/routes";
import { useSession } from "@/lib/auth-client";
import { useUnread } from "@/lib/unread";
import { navForRole } from "@/lib/roles";
import { MobileAccountActions } from "./account-actions";
import { cn } from "@/lib/utils";

/**
 * The only client component in the header: it needs state for open/closed.
 * Keeping interactivity this small keeps the rest of the page server-rendered.
 *
 * The panel stays mounted (inert while closed) so it can animate both ways:
 * a frosted, see-through sheet fades in and the links rise in one by one.
 */
export function MobileNav({ items: allItems }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const { data } = useSession();
  const items = navForRole(allItems, data?.user.role);
  const panelId = useId();
  const news = useUnread();

  // Close with Escape, and stop the page from scrolling behind the open menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const close = () => setOpen(false);
  /** Stagger for the i-th item; closing is quick and all at once. */
  const stagger = (i: number): CSSProperties => ({
    transitionDelay: open ? `${120 + i * 55}ms` : "0ms",
  });
  const rise = cn(
    "transition-[opacity,translate] duration-500 ease-(--ease-out-quart) motion-reduce:transition-none",
    open ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
  );

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        className="relative inline-flex size-11 items-center justify-center rounded-full bg-white/50 ring-1 ring-navy-900/10 backdrop-blur-md transition-colors hover:bg-white/80"
      >
        {!open && (
          <CountBadge
            count={news.total}
            label="new"
            className="absolute -top-1 -right-1 ring-2 ring-white"
          />
        )}
        {/* Three red bars that fold into an X. */}
        <span aria-hidden="true" className="relative block h-4 w-[22px]">
          {[
            open ? "top-1/2 -translate-y-1/2 rotate-45" : "top-0",
            open ? "top-1/2 -translate-y-1/2 scale-x-0 opacity-0" : "top-1/2 -translate-y-1/2",
            open ? "top-1/2 -translate-y-1/2 -rotate-45" : "top-full -translate-y-full",
          ].map((state, i) => (
            <span
              key={i}
              className={cn(
                "absolute left-0 h-[2.5px] w-full rounded-full bg-brand-600 transition-all duration-300 ease-(--ease-out-quart) motion-reduce:transition-none",
                i === 1 && !open && "right-0 left-auto w-[70%]",
                state,
              )}
            />
          ))}
        </span>
      </button>

      <div
        id={panelId}
        inert={!open}
        className={cn(
          "fixed inset-x-0 top-20 bottom-0 z-40 overflow-y-auto border-t border-white/50 bg-white/55 px-5 pt-4 pb-8 backdrop-blur-2xl backdrop-saturate-150 transition-[opacity,visibility] duration-300 supports-[not(backdrop-filter:blur(1px))]:bg-white/95 motion-reduce:transition-none",
          open ? "visible opacity-100" : "invisible opacity-0",
        )}
      >
        <nav aria-label="Mobile">
          <ul className="flex flex-col">
            {items.map((item, i) => (
              <li key={item.href} className={rise} style={stagger(i)}>
                <Link
                  href={item.href}
                  onClick={close}
                  className="group flex items-center justify-between border-b border-navy-900/10 py-4 text-lg font-medium text-navy-900 transition-colors hover:text-brand-600"
                >
                  <span className="inline-flex items-center gap-2">
                    {item.label}
                    {isComingSoon(item.href) && <SoonBadge long />}
                  </span>
                  <ArrowRight
                    className="size-4 -translate-x-1 text-brand-600 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className={cn("mt-6 flex flex-col gap-3", rise)} style={stagger(items.length)}>
          <MobileAccountActions onNavigate={close} />
        </div>
      </div>
    </div>
  );
}
