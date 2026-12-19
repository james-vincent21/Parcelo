"use client";

import Link from "next/link";
import { SoonBadge } from "@/components/shared";
import { marketingNav } from "@/config/navigation";
import { isComingSoon } from "@/config/routes";
import { useSession } from "@/lib/auth-client";
import { navForRole } from "@/lib/roles";

/**
 * The header's main links. Riders see "My deliveries" where others see
 * "Ship & Track"; staff get an Admin link first.
 */
export function MainNav() {
  const { data } = useSession();
  const items = navForRole(marketingNav, data?.user.role);
  return (
    <ul className="flex items-center gap-1 xl:gap-2">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[15px] font-medium whitespace-nowrap text-navy-900 transition-colors hover:text-brand-600 xl:px-4"
          >
            {item.label}
            {isComingSoon(item.href) && <SoonBadge />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
