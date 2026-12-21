"use client";

import { useEffect, useState } from "react";
import { Banknote, Clock3, LocateFixed, MapPin, Package, Phone, Timer } from "lucide-react";
import {
  LIVE_FRESH_SECONDS,
  LIVE_LAST_SEEN_MINUTES,
  STATUS_LABEL,
  type AdminRider,
} from "@parcelo/shared";
import { Avatar, TileMap } from "@/components/shared";
import { cn } from "@/lib/utils";
import { formatKm, formatPence, telHref } from "@/modules/parcels";
import { adminAction, clock, timeAgo, useAdminData } from "../lib/use-admin-data";
import { Chips, Empty, Loading, Panel, SmallButton } from "./ui";

type Filter = "all" | "online" | "offline" | "pending";

const STATE = {
  BUSY: { label: "On a job", className: "bg-brand-50 text-brand-700 ring-brand-200" },
  AVAILABLE: {
    label: "Online · free",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  OFFLINE: { label: "Offline", className: "bg-cool-grey text-navy-900/55 ring-navy-900/10" },
} as const;

const APPROVAL = {
  approved: "bg-emerald-50 text-emerald-700",
  pending: "bg-amber-50 text-amber-800",
  suspended: "bg-red-50 text-red-700",
} as const;

/** Every rider: who is online, what they are doing right now, approval and cash to settle. */
export function RidersTab() {
  const { data, reload } = useAdminData<AdminRider[]>("/admin/riders");
  const [filter, setFilter] = useState<Filter>("all");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(timer);
  }, []);

  if (!data) return <Loading />;

  const online = data.filter((rider) => rider.state !== "OFFLINE");
  const shown = data
    .filter((rider) =>
      filter === "online"
        ? rider.state !== "OFFLINE"
        : filter === "offline"
          ? rider.state === "OFFLINE" && rider.status === "approved"
          : filter === "pending"
            ? rider.status === "pending"
            : true,
    )
    .sort((a, b) => rank(a) - rank(b));

  const setStatus = async (rider: AdminRider, status: AdminRider["status"]) => {
    if (
      status === "suspended" &&
      !confirm(`Suspend ${rider.name}? They go offline and get no more jobs.`)
    )
      return;
    if (
      await adminAction(
        `/admin/riders/${rider.id}/status`,
        { status },
        `${rider.name} is now ${status}.`,
      )
    )
      void reload();
  };

  const settle = async (rider: AdminRider) => {
    if (!confirm(`Mark ${formatPence(rider.codOwedPence)} from ${rider.name} as received?`)) return;
    if (await adminAction(`/admin/riders/${rider.id}/settle-cod`, {}, "Cash marked as received."))
      void reload();
  };

  const onMap = online.filter((rider) => rider.location);

  return (
    <div className="grid grid-cols-1 gap-6">
      <Panel title={`Where riders are now · ${online.length} online`}>
        {onMap.length === 0 ? (
          <Empty>No rider is online right now.</Empty>
        ) : (
          <>
            <TileMap
              height={320}
              pins={onMap.map((rider) => ({
                lat: rider.location!.lat,
                lng: rider.location!.lng,
                kind: rider.state === "BUSY" ? ("drop" as const) : ("rider" as const),
                label: rider.name.split(/\s+/)[0] ?? rider.name,
              }))}
            />
            <p className="mt-2 text-xs text-navy-900/55">
              Green: free and waiting. Red: on a job. Fixed-spot riders show at their postcode; live
              GPS riders at their last reading.
            </p>
          </>
        )}
      </Panel>
      <Panel
        title="Riders"
        actions={
          <Chips
            value={filter}
            onChange={setFilter}
            options={[
              { id: "all", label: "All", count: data.length },
              { id: "online", label: "Active", count: online.length },
              {
                id: "offline",
                label: "Inactive",
                count: data.filter((r) => r.state === "OFFLINE" && r.status === "approved").length,
              },
              {
                id: "pending",
                label: "To approve",
                count: data.filter((r) => r.status === "pending").length,
              },
            ]}
          />
        }
      >
        {shown.length === 0 ? (
          <Empty>No riders here.</Empty>
        ) : (
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {shown.map((rider) => (
              <li
                key={rider.id}
                className="grid grid-cols-1 gap-3 rounded-2xl p-4 ring-1 ring-navy-900/8"
              >
                <div className="flex items-start gap-3">
                  <div className="relative">
                    <Avatar name={rider.name} image={rider.image} size={48} />
                    <span
                      className={cn(
                        "absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full ring-2 ring-white",
                        rider.state === "OFFLINE"
                          ? "bg-navy-900/25"
                          : rider.state === "BUSY"
                            ? "bg-brand-500"
                            : "bg-emerald-500",
                      )}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-navy-900">{rider.name}</p>
                    <p className="truncate text-sm text-navy-900/55">{rider.email}</p>
                    {rider.phone && (
                      <a
                        href={telHref(rider.phone)}
                        className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap text-emerald-700"
                      >
                        <Phone className="size-3.5" aria-hidden="true" /> {rider.phone}
                      </a>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-semibold ring-1",
                        STATE[rider.state].className,
                      )}
                    >
                      {STATE[rider.state].label}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-semibold capitalize",
                        APPROVAL[rider.status],
                      )}
                    >
                      {rider.status}
                    </span>
                  </div>
                </div>

                {/* What they're doing now */}
                <div className="grid grid-cols-1 gap-1.5 rounded-xl bg-cool-grey p-3 text-sm text-navy-900/75">
                  {rider.job ? (
                    <p className="flex items-center gap-2">
                      <Package className="size-4 text-brand-600" aria-hidden="true" />
                      <span>
                        On{" "}
                        <span className="font-mono font-semibold text-navy-900">
                          {rider.job.trackingCode}
                        </span>{" "}
                        · {STATUS_LABEL[rider.job.status]}
                      </span>
                    </p>
                  ) : rider.offer ? (
                    <p className="flex items-center gap-2">
                      <Timer className="size-4 text-amber-600" aria-hidden="true" />
                      <span>
                        Deciding on{" "}
                        <span className="font-mono font-semibold text-navy-900">
                          {rider.offer.trackingCode}
                        </span>{" "}
                        · {formatKm(rider.offer.distanceKm)} to pickup ·{" "}
                        {Math.max(
                          0,
                          Math.round((new Date(rider.offer.expiresAt).getTime() - now) / 1000),
                        )}
                        s left
                      </span>
                    </p>
                  ) : rider.state !== "OFFLINE" ? (
                    <p className="flex items-center gap-2">
                      <Clock3 className="size-4 text-emerald-600" aria-hidden="true" /> Waiting for
                      a job
                    </p>
                  ) : (
                    <p className="flex items-center gap-2">
                      <Clock3 className="size-4" aria-hidden="true" /> Not working now
                    </p>
                  )}
                  {rider.state !== "OFFLINE" && rider.location && (
                    <p className="flex items-center gap-2">
                      {rider.location.mode === "fixed" ? (
                        <>
                          <MapPin className="size-4" aria-hidden="true" /> At {rider.location.label}
                        </>
                      ) : (
                        <>
                          <LocateFixed className="size-4" aria-hidden="true" /> Live GPS ·{" "}
                          {timeAgo(rider.location.updatedAt, now)}
                          {gpsAge(rider.location.updatedAt, now) > LIVE_LAST_SEEN_MINUTES * 60 ? (
                            <span className="font-semibold text-red-700">
                              {" "}
                              · lost, not getting jobs
                            </span>
                          ) : gpsAge(rider.location.updatedAt, now) > LIVE_FRESH_SECONDS ? (
                            <span className="font-semibold text-amber-700">
                              {" "}
                              · paused (page closed?)
                            </span>
                          ) : null}
                        </>
                      )}
                      {rider.onlineUntil && (
                        <span className="ml-auto text-xs">until {clock(rider.onlineUntil)}</span>
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-navy-900/60">{rider.delivered} delivered</span>
                  {rider.codOwedPence > 0 && (
                    <button
                      type="button"
                      onClick={() => settle(rider)}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
                    >
                      <Banknote className="size-3.5" aria-hidden="true" /> Holds{" "}
                      {formatPence(rider.codOwedPence)} · Settle
                    </button>
                  )}
                  <span className="ml-auto flex gap-1.5">
                    {rider.status !== "approved" && (
                      <SmallButton tone="good" onClick={() => setStatus(rider, "approved")}>
                        Approve
                      </SmallButton>
                    )}
                    {rider.status !== "suspended" && (
                      <SmallButton tone="bad" onClick={() => setStatus(rider, "suspended")}>
                        Suspend
                      </SmallButton>
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

const gpsAge = (iso: string, now: number) => (now - new Date(iso).getTime()) / 1000;

function rank(rider: AdminRider) {
  if (rider.status === "pending") return 0;
  if (rider.state === "BUSY") return 1;
  if (rider.state === "AVAILABLE") return 2;
  return rider.status === "approved" ? 3 : 4;
}
