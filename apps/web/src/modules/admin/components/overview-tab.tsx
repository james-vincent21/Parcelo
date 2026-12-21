"use client";

import {
  AlertTriangle,
  Banknote,
  Bike,
  CircleCheck,
  Gift,
  LifeBuoy,
  Package,
  Truck,
  UserRoundCog,
} from "lucide-react";
import { PARCEL_STATUSES, STATUS_LABEL, type AdminOverview } from "@parcelo/shared";
import { cn } from "@/lib/utils";
import { formatPence } from "@/modules/parcels";
import type { Tab } from "./admin-dashboard";
import { Loading, Panel } from "./ui";

export function OverviewTab({
  overview,
  onOpen,
}: {
  overview: AdminOverview | null;
  onOpen: (tab: Tab) => void;
}) {
  if (!overview) return <Loading />;
  const active =
    overview.parcels.ASSIGNED + overview.parcels.PICKED_UP + overview.parcels.IN_TRANSIT;

  const tiles = [
    {
      label: "Waiting for a rider",
      value: overview.parcels.PENDING,
      icon: Package,
      tab: "parcels" as Tab,
    },
    { label: "On the road", value: active, icon: Truck, tab: "parcels" as Tab },
    {
      label: "Delivered",
      value: overview.parcels.DELIVERED,
      icon: CircleCheck,
      tab: "parcels" as Tab,
    },
    {
      label: "Riders online",
      value: overview.riders.online,
      icon: Bike,
      tab: "riders" as Tab,
      hint: `${overview.riders.busy} on a job`,
    },
    {
      label: "Riders to approve",
      value: overview.riders.pending,
      icon: UserRoundCog,
      tab: "riders" as Tab,
      warn: overview.riders.pending > 0,
    },
    {
      label: "Unread support",
      value: overview.supportUnread,
      icon: LifeBuoy,
      tab: "support" as Tab,
      warn: overview.supportUnread > 0,
    },
    {
      label: "Cash held by riders",
      value: formatPence(overview.codOwedPence),
      icon: Banknote,
      tab: "riders" as Tab,
    },
    {
      label: "Delivery price",
      value: overview.freeDelivery ? "Free" : "Charging",
      icon: Gift,
      tab: "pricing" as Tab,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-6">
      {overview.waitingTooLong > 0 && (
        <button
          type="button"
          onClick={() => onOpen("parcels")}
          className="flex items-center gap-3 rounded-2xl bg-red-50 p-4 text-left text-red-900 ring-1 ring-red-200 motion-safe:animate-pop-in"
        >
          <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
          <span>
            <strong>
              {overview.waitingTooLong} parcel{overview.waitingTooLong === 1 ? "" : "s"}
            </strong>{" "}
            waiting over 10 minutes with no rider. Assign one by hand.
          </span>
        </button>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile, i) => (
          <button
            key={tile.label}
            type="button"
            onClick={() => onOpen(tile.tab)}
            className={cn(
              "grid grid-cols-1 gap-3 rounded-[1.5rem] bg-white p-5 text-left ring-1 ring-navy-900/8 transition-shadow hover:shadow-lg motion-safe:animate-fade-up",
              tile.warn && "ring-2 ring-brand-500",
            )}
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <tile.icon className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-2xl font-bold tracking-tight text-navy-900">
                {tile.value}
              </span>
              <span className="block text-sm text-navy-900/60">{tile.label}</span>
              {tile.hint && <span className="block text-xs text-navy-900/45">{tile.hint}</span>}
            </span>
          </button>
        ))}
      </div>

      <Panel title="Parcels by status">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {PARCEL_STATUSES.map((status) => (
            <li key={status} className="rounded-2xl bg-cool-grey p-3">
              <p className="text-xl font-bold text-navy-900">{overview.parcels[status]}</p>
              <p className="text-xs text-navy-900/60">{STATUS_LABEL[status]}</p>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
