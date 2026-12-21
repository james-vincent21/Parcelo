"use client";

import { useState, type FormEvent } from "react";
import { Gift, LoaderCircle, Save } from "lucide-react";
import {
  PARCEL_TYPES,
  PARCEL_TYPE_LABEL,
  deliveryChargeFor,
  type PricingSettings,
} from "@parcelo/shared";
import { cn } from "@/lib/utils";
import { formatDateTime, formatPence } from "@/modules/parcels";
import { adminAction, useAdminData } from "../lib/use-admin-data";
import { Loading, Panel } from "./ui";
import { AreaPanel } from "./area-panel";

const toPounds = (pence: number) => (pence / 100).toFixed(2);
const toPence = (pounds: string) => Math.max(0, Math.round(Number(pounds || 0) * 100));

/** Delivery prices: free for everyone (launch offer), or a price per parcel type plus per mile. */
export function PricingTab() {
  const { data, reload } = useAdminData<PricingSettings>("/admin/pricing", { live: false });
  const [draft, setDraft] = useState<PricingSettings | null>(null);
  const [busy, setBusy] = useState(false);
  // Fresh prices from the server replace the form (adjusting state while rendering).
  const [seen, setSeen] = useState<PricingSettings | null>(null);
  if (data && data !== seen) {
    setSeen(data);
    setDraft(data);
  }

  if (!draft) return <Loading />;

  const save = async (event?: FormEvent, next = draft) => {
    event?.preventDefault();
    setBusy(true);
    const ok = await adminAction(
      "/admin/pricing",
      {
        free: next.free,
        basePence: next.basePence,
        includedMiles: next.includedMiles,
        perMilePence: next.perMilePence,
      },
      next.free ? "Delivery is free for new bookings." : "Prices saved. New bookings use them.",
      "PUT",
    );
    setBusy(false);
    if (ok) void reload();
  };

  const toggleFree = () => {
    const next = { ...draft, free: !draft.free };
    if (!next.free && !confirm("Start charging for new bookings with these prices?")) return;
    setDraft(next);
    void save(undefined, next);
  };

  const example = (miles: number) =>
    deliveryChargeFor({ ...draft, free: false }, "SMALL", miles * 1.609344);

  return (
    <div className="grid grid-cols-1 gap-6">
      <AreaPanel />
      <section
        className={cn(
          "flex flex-wrap items-center justify-between gap-4 rounded-[1.75rem] p-6 ring-1",
          draft.free ? "bg-emerald-50 ring-emerald-200" : "bg-white ring-navy-900/8",
        )}
      >
        <div className="flex items-center gap-4">
          <span
            className={cn(
              "inline-flex size-12 items-center justify-center rounded-2xl",
              draft.free ? "bg-emerald-500 text-white" : "bg-cool-grey text-navy-900/50",
            )}
          >
            <Gift className="size-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-lg font-bold text-navy-900">
              {draft.free ? "Delivery is free" : "Customers pay for delivery"}
            </p>
            <p className="text-sm text-navy-900/60">
              {draft.free
                ? "Every new booking costs £0. Turn off to charge the prices below."
                : "New bookings are charged the prices below."}
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={draft.free}
          aria-label="Free delivery"
          onClick={toggleFree}
          disabled={busy}
          className={cn(
            "relative h-9 w-16 rounded-full transition-colors disabled:opacity-60",
            draft.free ? "bg-emerald-500" : "bg-navy-900/20",
          )}
        >
          <span
            className={cn(
              "absolute top-1 left-1 size-7 rounded-full bg-white shadow transition-transform",
              draft.free && "translate-x-7",
            )}
          />
        </button>
      </section>

      <Panel title="Prices">
        <form onSubmit={save} className="grid grid-cols-1 gap-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PARCEL_TYPES.map((type) => (
              <Money
                key={type}
                label={PARCEL_TYPE_LABEL[type]}
                pence={draft.basePence[type]}
                onChange={(pence) =>
                  setDraft({ ...draft, basePence: { ...draft.basePence, [type]: pence } })
                }
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="grid grid-cols-1 gap-1.5 text-sm font-semibold text-navy-900">
              Miles included in the base price
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={draft.includedMiles}
                onChange={(event) =>
                  setDraft({ ...draft, includedMiles: Number(event.target.value) })
                }
                className="h-11 rounded-xl bg-cool-grey px-4 font-normal ring-1 ring-navy-900/10"
              />
            </label>
            <Money
              label="Each extra mile"
              pence={draft.perMilePence}
              onChange={(pence) => setDraft({ ...draft, perMilePence: pence })}
            />
          </div>
          <p className="rounded-xl bg-cool-grey p-3 text-sm text-navy-900/65">
            Example, small parcel: 1 mile {formatPence(example(1))} · 5 miles{" "}
            {formatPence(example(5))} · 10 miles {formatPence(example(10))}
            {draft.free && " (not charged while delivery is free)"}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-navy-900/50">
              {data?.updatedAt
                ? `Last changed ${formatDateTime(data.updatedAt)}`
                : "Using the default prices"}
              . Booked parcels keep their price.
            </p>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-navy-900 px-6 font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {busy ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}{" "}
              Save prices
            </button>
          </div>
        </form>
      </Panel>
    </div>
  );
}

function Money({
  label,
  pence,
  onChange,
}: {
  label: string;
  pence: number;
  onChange: (pence: number) => void;
}) {
  const [text, setText] = useState(toPounds(pence));
  const [seen, setSeen] = useState(pence);
  if (pence !== seen) {
    setSeen(pence);
    setText(toPounds(pence));
  }
  return (
    <label className="grid grid-cols-1 gap-1.5 text-sm font-semibold text-navy-900">
      {label}
      <span className="relative">
        <span className="absolute top-1/2 left-4 -translate-y-1/2 text-navy-900/50">£</span>
        <input
          inputMode="decimal"
          value={text}
          onChange={(event) => setText(event.target.value.replace(/[^\d.]/g, ""))}
          onBlur={() => onChange(toPence(text))}
          className="h-11 w-full rounded-xl bg-cool-grey pr-4 pl-8 font-normal ring-1 ring-navy-900/10"
        />
      </span>
    </label>
  );
}
