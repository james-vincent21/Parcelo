"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Banknote, Bike, PackageCheck, Phone } from "lucide-react";
import { toast } from "react-toastify";
import {
  PARCEL_TYPE_LABEL,
  SOCKET_EVENTS,
  isActive,
  type Parcel,
  type ParcelStats,
} from "@parcelo/shared";
import { HopBox } from "@/components/shared";
import { ButtonLink } from "@/components/ui";
import { routes } from "@/config/routes";
import { api, errorMessage } from "@/lib/api/client";
import { useSocketEvent } from "@/lib/socket";
import { formatDateTime, formatKm, formatPence, formatWeight, telHref } from "../lib/format";
import { StatusBadge } from "./status-badge";

/** "My deliveries": every job a rider has had, newest first. */
export function RiderDeliveries() {
  const [jobs, setJobs] = useState<Parcel[] | null>(null);
  const [stats, setStats] = useState<ParcelStats | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, counts] = await Promise.all([
        api<Parcel[]>("/parcels?limit=100"),
        api<ParcelStats>("/parcels/stats"),
      ]);
      setJobs(list);
      setStats(counts);
    } catch (error) {
      setJobs((current) => current ?? []);
      toast.error(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);
  useSocketEvent(SOCKET_EVENTS.PARCEL_UPDATE, () => void load());

  const current = jobs?.find((job) => isActive(job.status));

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Tile icon={PackageCheck} label="Delivered" value={stats ? String(stats.delivered) : "–"} />
        <Tile icon={Bike} label="All jobs" value={stats ? String(stats.total) : "–"} />
        <Tile
          icon={Banknote}
          label="Cash to hand in"
          value={stats ? formatPence(stats.codOwedPence) : "–"}
        />
      </div>

      {current && (
        <div className="flex flex-col gap-4 rounded-[1.75rem] bg-navy-900 p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-xs font-semibold tracking-wide text-brand-300 uppercase">
              Current job
            </p>
            <p className="mt-1 font-mono text-xl font-bold">{current.trackingCode}</p>
            <p className="text-sm text-white/70">
              {current.pickup.postcode} → {current.drop.postcode}
            </p>
          </div>
          <ButtonLink href={routes.rider}>
            Open in rider dashboard <ArrowRight aria-hidden="true" />
          </ButtonLink>
        </div>
      )}

      <section className="rounded-[1.75rem] bg-white p-5 ring-1 ring-navy-900/8 sm:p-6">
        <h2 className="mb-4 text-lg font-bold text-navy-900">My deliveries</h2>
        {jobs === null ? (
          <div className="grid gap-2" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-cool-grey" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <HopBox />
            <p className="mt-6 font-semibold text-navy-900">No deliveries yet</p>
            <p className="mt-1 text-sm text-navy-900/55">
              Go online in your dashboard and nearby jobs come to you.
            </p>
            <ButtonLink href={routes.rider} className="mt-5">
              Go to rider dashboard
            </ButtonLink>
          </div>
        ) : (
          <ul className="grid gap-3">
            {jobs.map((job) => (
              <li key={job.id} className="rounded-2xl p-4 ring-1 ring-navy-900/8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-navy-900">{job.trackingCode}</span>
                  <StatusBadge status={job.status} />
                </div>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <p>
                    <span className="block text-xs font-semibold text-navy-900/45 uppercase">
                      Collect
                    </span>
                    <span className="font-semibold text-navy-900">{job.pickup.name}</span>
                    <span className="block text-navy-900/65">
                      {job.pickup.address}, {job.pickup.postcode}
                    </span>
                  </p>
                  <p>
                    <span className="block text-xs font-semibold text-navy-900/45 uppercase">
                      Deliver
                    </span>
                    <span className="font-semibold text-navy-900">{job.drop.name}</span>
                    <span className="block text-navy-900/65">
                      {job.drop.address}, {job.drop.postcode}
                    </span>
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-navy-900/8 pt-3 text-xs text-navy-900/60">
                  <span>{PARCEL_TYPE_LABEL[job.parcelType]}</span>
                  <span>{formatWeight(job.weightGrams)}</span>
                  <span>~{formatKm(job.distanceKm)}</span>
                  {job.codPence > 0 && (
                    <span className="font-semibold text-navy-900">
                      Cash {formatPence(job.codPence)}
                    </span>
                  )}
                  <span>{formatDateTime(job.assignedAt ?? job.createdAt)}</span>
                  {isActive(job.status) && (
                    <a
                      href={telHref(job.drop.phone)}
                      className="ml-auto inline-flex items-center gap-1 font-semibold text-emerald-700"
                    >
                      <Phone className="size-3.5" aria-hidden="true" /> Call receiver
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Tile({ icon: Icon, label, value }: { icon: typeof Bike; label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 rounded-[1.5rem] bg-white p-5 ring-1 ring-navy-900/8">
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-sm font-medium text-navy-900/55">{label}</p>
        <p className="text-2xl font-bold tracking-tight text-navy-900">{value}</p>
      </div>
    </div>
  );
}
