"use client";

import Link from "next/link";
import { SoonBadge } from "@/components/shared";
import { footerNav, type NavGroup } from "@/config/navigation";
import { isComingSoon, routes } from "@/config/routes";
import { useSession } from "@/lib/auth-client";

/** Riders don't ship parcels: their first column is about their deliveries. */
const riderColumn: NavGroup = {
  title: "My deliveries",
  items: [
    { label: "My deliveries", href: routes.shipTrack },
    { label: "Rider dashboard", href: routes.rider },
    { label: "Track a parcel", href: routes.track },
  ],
};

/**
 * The footer's link columns. A client component only so riders see their
 * own column; the rest of the footer stays server-rendered and cached.
 * Links to pages that aren't built yet carry a "Soon" badge.
 */
export function FooterLinks() {
  const { data } = useSession();
  const groups =
    data?.user.role === "rider"
      ? footerNav.map((group, i) => (i === 0 ? riderColumn : group))
      : footerNav;

  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
      {groups.map((group) => (
        <nav key={group.title} aria-label={group.title}>
          <h2 className="text-sm font-semibold tracking-wide text-white">{group.title}</h2>
          <ul className="mt-5 space-y-3.5">
            {group.items.map((item) => (
              <li key={item.label}>
                {/* Inline, so a "Soon" badge flows after the words like one more word. */}
                <Link
                  href={item.href}
                  className="group text-[15px] text-white/65 transition-colors hover:text-white"
                >
                  {/* Small red dash slides in on hover. */}
                  <span
                    aria-hidden="true"
                    className="inline-block h-0.5 w-0 rounded-full bg-brand-600 align-middle transition-all duration-300 group-hover:mr-1.5 group-hover:w-3"
                  />
                  {item.label}
                  {isComingSoon(item.href) && (
                    <SoonBadge tone="dark" className="ml-2 align-middle" />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </div>
  );
}
