"use client";

import { useMemo, useState } from "react";
import {
  Bike,
  Code,
  KeyRound,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  LifeBuoy,
  Package,
  PoundSterling,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AdminOverview, Profile } from "@parcelo/shared";
import { CountBadge } from "@/components/shared";
import { useSocketConnected } from "@/lib/socket";
import { useSignOut } from "@/lib/use-sign-out";
import { useTitleBadge } from "@/lib/use-title-badge";
import { cn } from "@/lib/utils";
import { useAdminData } from "../lib/use-admin-data";
import { useSeenCounts } from "../lib/use-seen-counts";
import { ApiKeysTab } from "./api-keys-tab";
import { LoginsTab } from "./logins-tab";
import { OverviewTab } from "./overview-tab";
import { ParcelsTab } from "./parcels-tab";
import { PricingTab } from "./pricing-tab";
import { RidersTab } from "./riders-tab";
import { SupportTab } from "./support-tab";
import { TeamTab } from "./team-tab";
import { UsersTab } from "./users-tab";

export type Tab =
  "overview" | "parcels" | "riders" | "users" | "logins" | "pricing" | "api" | "team" | "support";

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "parcels", label: "Parcels", icon: Package },
  { id: "riders", label: "Riders", icon: Bike },
  { id: "users", label: "Users", icon: Users },
  { id: "logins", label: "Sign-ins", icon: KeyRound },
  { id: "pricing", label: "Pricing & area", icon: PoundSterling },
  { id: "api", label: "API", icon: Code },
  { id: "team", label: "Admins", icon: ShieldCheck },
  { id: "support", label: "Support", icon: LifeBuoy },
];

/** The staff dashboard. Every tab refreshes itself when the server says something changed. */
export function AdminDashboard({ me }: { me: Profile }) {
  const [tab, setTab] = useState<Tab>("overview");
  const { data: overview } = useAdminData<AdminOverview>("/admin/overview");
  const { signOut, busy } = useSignOut();
  const connected = useSocketConnected();

  // Accounts and sign-ins: new since this browser last opened that tab.
  const totals = useMemo(
    () => (overview ? { users: overview.usersTotal, logins: overview.signInsTotal } : null),
    [overview],
  );
  const fresh = useSeenCounts(totals, tab);

  /** What needs staff, per tab: shown as a count on the tab. */
  const badge = (id: Tab): number => {
    if (!overview) return 0;
    if (id === "parcels") return overview.parcels.PENDING; // waiting for a rider
    if (id === "riders") return overview.riders.pending; // waiting for approval
    if (id === "support") return overview.supportUnread;
    if (id === "users") return fresh.users ?? 0;
    if (id === "logins") return fresh.logins ?? 0;
    return 0;
  };
  const needsStaff = badge("parcels") + badge("riders") + badge("support");
  useTitleBadge(needsStaff + badge("users"));

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">
            Parcelo staff · {me.name.split(/\s+/)[0]}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
            Admin panel
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <p className="flex items-center gap-2 text-sm text-navy-900/60">
            <span className="relative flex size-2.5">
              {connected && (
                <span className="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
              )}
              <span
                className={cn(
                  "relative inline-flex size-2.5 rounded-full",
                  connected ? "bg-emerald-500" : "bg-amber-500",
                )}
              />
            </span>
            {connected ? "Live" : "Reconnecting…"}
          </p>
          <button
            type="button"
            onClick={signOut}
            disabled={busy}
            className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-60"
          >
            {busy ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            Sign out
          </button>
        </div>
      </header>

      <nav aria-label="Admin sections" className="-mx-4 overflow-x-auto px-4">
        <ul className="flex w-max gap-1.5 rounded-full bg-white p-1.5 ring-1 ring-navy-900/8">
          {TABS.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => setTab(id)}
                aria-current={tab === id ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
                  tab === id ? "bg-navy-900 text-white" : "text-navy-900/70 hover:bg-cool-grey",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
                <CountBadge
                  count={badge(id)}
                  label={id === "users" || id === "logins" ? "new" : "waiting"}
                  className={cn(
                    (id === "users" || id === "logins") && "bg-navy-500",
                    id === "parcels" && overview?.waitingTooLong && "motion-safe:animate-pulse",
                  )}
                />
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div key={tab} className="motion-safe:animate-fade-up">
        {tab === "overview" && <OverviewTab overview={overview} onOpen={setTab} />}
        {tab === "parcels" && <ParcelsTab />}
        {tab === "riders" && <RidersTab />}
        {tab === "users" && <UsersTab meId={me.id} />}
        {tab === "logins" && <LoginsTab />}
        {tab === "pricing" && <PricingTab />}
        {tab === "api" && <ApiKeysTab />}
        {tab === "team" && <TeamTab />}
        {tab === "support" && <SupportTab />}
      </div>
    </div>
  );
}
