"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Banknote, Bike, CircleCheck, Package, Truck } from "lucide-react";
import { SOCKET_EVENTS, type Parcel, type ParcelStats } from "@parcelo/shared";
import { HopBox } from "@/components/shared";
import { ButtonLink } from "@/components/ui";
import { routes } from "@/config/routes";
import { api } from "@/lib/api/client";
import { useSocketEvent } from "@/lib/socket";
import { formatDateTime, formatPence } from "../lib/format";
import { StatusBadge } from "./status-badge";

/**
 * The profile's parcel box: counts and the latest few, for customers (what
 * they sent) and riders (their jobs). Live: refreshes when a parcel moves.
 */
export function ParcelSummary({ role }: { role: "customer" | "rider" }) {
  const [stats, setStats] = useState<ParcelStats | null>(null);
  const [recent, setRecent] = useState<Parcel[] | null>(null);
  const rider = role === "rider";

  const load = useCallback(
    () =>
      Promise.all([api<ParcelStats>("/parcels/stats"), api<Parcel[]>("/parcels?limit=5")]).then(
        ([counts, list]) => {
          setStats(counts);
          setRecent(list);
        },
        () => setRecent((current) => current ?? []),
      ),
    [],
  );

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);
  useSocketEvent(SOCKET_EVENTS.PARCEL_UPDATE, () => void load());

  const tiles = rider
    ? [
        { label: "Delivered", value: stats?.delivered, icon: CircleCheck },
        { label: "On a job now", value: stats?.active, icon: Bike },
        {
          label: "Cash to hand in",
          value: stats ? formatPence(stats.codOwedPence) : undefined,
          icon: Banknote,
        },
      ]
    : [
        { label: "Sent", value: stats?.total, icon: Package },
        { label: "On the way", value: stats?.active, icon: Truck },
        { label: "Delivered", value: stats?.delivered, icon: CircleCheck },
      ];

  const home = rider ? routes.rider : routes.shipTrack;

  if (recent && recent.length === 0) {
    return (
      <div className="flex flex-col items-center px-4 py-8 text-center">
        <div className="scale-150">
          <HopBox />
        </div>
        <h3 className="mt-8 text-lg font-bold text-navy-900">
          {rider ? "No jobs yet" : "No parcels yet"}
        </h3>
        <p className="mt-1.5 max-w-md text-navy-900/60">
          {rider
            ? "Go online in your rider dashboard and the nearest parcels are offered to you."
            : "When you book a delivery it shows up here, with its live status and your rider's details."}
        </p>
        <ButtonLink href={home} className="mt-6">
          {rider ? "Open rider dashboard" : "Book your first delivery"}
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-3 gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-2xl bg-cool-grey p-4">
            <tile.icon className="size-5 text-brand-600" aria-hidden="true" />
            <p className="mt-2 text-2xl font-bold tracking-tight text-navy-900">
              {tile.value ?? "–"}
            </p>
            <p className="text-sm text-navy-900/60">{tile.label}</p>
          </div>
        ))}
      </div>

      {recent === null ? (
        <div className="grid gap-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-cool-grey" />
          ))}
        </div>
      ) : (
        <ul className="grid gap-2">
          {recent.map((parcel) => (
            <li
              key={parcel.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl p-3 ring-1 ring-navy-900/8"
            >
              <span className="font-mono font-bold text-navy-900">{parcel.trackingCode}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-navy-900/60">
                {parcel.pickup.postcode} → {parcel.drop.postcode} ·{" "}
                {formatDateTime(parcel.createdAt)}
              </span>
              <StatusBadge status={parcel.status} />
            </li>
          ))}
        </ul>
      )}

      <ButtonLink href={home} variant="outline" className="justify-self-start">
        {rider ? "Rider dashboard" : "All parcels and tracking"} <ArrowRight aria-hidden="true" />
      </ButtonLink>
    </div>
  );
}
