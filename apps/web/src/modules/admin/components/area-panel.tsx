"use client";

import { useState } from "react";
import { LoaderCircle, Radius, Save } from "lucide-react";
import { DISPATCH_AREA_LIMITS, MILE_KM, type DispatchArea } from "@parcelo/shared";
import { formatDateTime } from "@/modules/parcels";
import { adminAction, useAdminData } from "../lib/use-admin-data";
import { Loading, Panel } from "./ui";

const STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15];
const mi = (km: number) => `${(km / MILE_KM).toFixed(1)} mi`;

/** How far from a pickup riders are asked. Never wider than this, however long a parcel waits. */
export function AreaPanel() {
  const { data, reload } = useAdminData<DispatchArea>("/admin/dispatch-area", { live: false });
  const [km, setKm] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  if (!data) return <Loading />;
  const value = km ?? data.maxRadiusKm;

  const save = async () => {
    setBusy(true);
    const ok = await adminAction(
      "/admin/dispatch-area",
      { maxRadiusKm: value },
      `Riders are now asked within ${value} km (${mi(value)}) of a pickup.`,
      "PUT",
    );
    setBusy(false);
    if (ok) {
      setKm(null);
      void reload();
    }
  };

  return (
    <Panel title="Rider search area">
      <div className="grid grid-cols-1 gap-4">
        <p className="flex items-start gap-3 text-navy-900/70">
          <Radius className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
          <span>
            A job is offered only to riders within this distance of its pickup. The search starts at
            3 km and widens while the parcel waits, but <strong>never past this limit</strong>: a
            rider on the other side of town never sees it. If no one is in range for 10 minutes you
            get an alert and can assign a rider by hand.
          </span>
        </p>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Largest distance">
          {STEPS.filter(
            (s) => s >= DISPATCH_AREA_LIMITS.minKm && s <= DISPATCH_AREA_LIMITS.maxKm,
          ).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={value === s}
              onClick={() => setKm(s)}
              className={
                value === s
                  ? "h-11 rounded-xl bg-navy-900 px-3.5 text-sm font-semibold text-white"
                  : "h-11 rounded-xl px-3.5 text-sm font-semibold text-navy-900 ring-1 ring-navy-900/12 hover:ring-navy-900/30"
              }
            >
              {s} km
              <span className="block text-[11px] font-normal opacity-70">{mi(s)}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-navy-900/50">
            {data.updatedAt ? `Last changed ${formatDateTime(data.updatedAt)}` : "Default: 5 km"}. A
            city district is usually 2–4 km across.
          </p>
          <button
            type="button"
            onClick={save}
            disabled={busy || value === data.maxRadiusKm}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-navy-900 px-6 font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}{" "}
            Save area
          </button>
        </div>
      </div>
    </Panel>
  );
}
