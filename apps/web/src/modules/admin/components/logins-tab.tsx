"use client";

import { LogIn, LogOut, ShieldX } from "lucide-react";
import type { AuthEvent } from "@parcelo/shared";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/modules/parcels";
import { useAdminData } from "../lib/use-admin-data";
import { Empty, Loading, Panel } from "./ui";

const KIND = {
  LOGIN: { label: "Signed in", icon: LogIn, className: "bg-emerald-50 text-emerald-700" },
  LOGOUT: { label: "Signed out", icon: LogOut, className: "bg-cool-grey text-navy-900/60" },
  LOGIN_BLOCKED: { label: "Blocked (banned)", icon: ShieldX, className: "bg-red-50 text-red-700" },
} as const;

/** Browser, in a few words, from a user-agent string. */
function device(ua: string | null): string {
  if (!ua) return "Unknown device";
  const os = /iPhone|iPad/.test(ua)
    ? "iPhone"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X/.test(ua)
        ? "Mac"
        : /Windows/.test(ua)
          ? "Windows"
          : "Other";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  return `${browser} on ${os}`;
}

/** Sign-ins and sign-outs, newest first (kept for a year). */
export function LoginsTab() {
  const { data } = useAdminData<AuthEvent[]>("/admin/auth-events?limit=200");

  return (
    <Panel title="Sign-in log">
      {!data ? (
        <Loading />
      ) : data.length === 0 ? (
        <Empty>No sign-ins yet.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-xs text-navy-900/50 uppercase">
              <tr>
                <th className="py-2 pr-3 font-semibold">When</th>
                <th className="py-2 pr-3 font-semibold">Who</th>
                <th className="py-2 pr-3 font-semibold">What</th>
                <th className="py-2 pr-3 font-semibold">Device</th>
                <th className="py-2 font-semibold">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-900/6">
              {data.map((event) => {
                const kind = KIND[event.type];
                return (
                  <tr key={event.id}>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-navy-900/60 tabular-nums">
                      {formatDateTime(event.at)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold text-navy-900">{event.name ?? "Unknown"}</span>
                      <span className="block text-xs text-navy-900/50">
                        {event.email} {event.role && `· ${event.role}`}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                          kind.className,
                        )}
                      >
                        <kind.icon className="size-3.5" aria-hidden="true" /> {kind.label}
                      </span>
                    </td>
                    <td
                      className="py-2.5 pr-3 text-navy-900/65"
                      title={event.userAgent ?? undefined}
                    >
                      {device(event.userAgent)}
                    </td>
                    <td className="py-2.5 font-mono text-xs text-navy-900/55">{event.ip ?? "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
