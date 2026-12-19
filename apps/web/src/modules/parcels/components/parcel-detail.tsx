"use client";

import { useState } from "react";
import { Banknote, Bike, Copy, KeyRound, LoaderCircle, Phone, Radar, XCircle } from "lucide-react";
import { toast } from "react-toastify";
import { PARCEL_TYPE_LABEL, isActive, isCancellable, type Parcel } from "@parcelo/shared";
import { Avatar } from "@/components/shared";
import { Button } from "@/components/ui";
import { api, errorMessage } from "@/lib/api/client";
import { formatKm, formatPence, formatWeight, telHref } from "../lib/format";
import { ChatPanel } from "./chat-panel";
import { StatusBadge } from "./status-badge";
import { StatusTimeline } from "./status-timeline";

/** One parcel, as its customer sees it: rider, delivery code, journey and chat. */
export function ParcelDetail({
  parcel,
  meId,
  onChange,
}: {
  parcel: Parcel;
  meId: string;
  onChange: (parcel: Parcel) => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const active = isActive(parcel.status);

  const cancel = async () => {
    if (!window.confirm(`Cancel parcel ${parcel.trackingCode}?`)) return;
    setCancelling(true);
    try {
      onChange(await api<Parcel>(`/parcels/${parcel.id}/cancel`, { method: "POST", body: {} }));
      toast.success("Parcel cancelled.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setCancelling(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard?.writeText(parcel.trackingCode).catch(() => undefined);
    toast.info("Tracking code copied.");
  };

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-navy-900/50 uppercase">
            Tracking code
          </p>
          <button
            type="button"
            onClick={copy}
            className="group mt-0.5 inline-flex items-center gap-2 font-mono text-xl font-bold tracking-wider break-all text-navy-900 sm:text-2xl"
          >
            {parcel.trackingCode}
            <Copy
              className="size-4 text-navy-900/30 group-hover:text-navy-900/70"
              aria-label="Copy"
            />
          </button>
        </div>
        <StatusBadge status={parcel.status} className="text-sm" />
      </div>

      {/* Rider */}
      {parcel.rider ? (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-navy-900 p-4 text-white">
          <Avatar
            name={parcel.rider.name}
            image={parcel.rider.image}
            size={52}
            className="ring-2 ring-white/80"
          />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-brand-300 uppercase">
              <Bike className="size-3.5" aria-hidden="true" /> Your rider
            </p>
            <p className="truncate text-lg font-bold">{parcel.rider.name}</p>
            {parcel.rider.phone && <p className="text-sm text-white/70">{parcel.rider.phone}</p>}
          </div>
          {parcel.rider.phone && active && (
            <a
              href={telHref(parcel.rider.phone)}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-500 px-5 font-semibold text-white transition-colors hover:bg-emerald-600"
            >
              <Phone className="size-4" aria-hidden="true" /> Call
            </a>
          )}
        </div>
      ) : parcel.status === "PENDING" ? (
        <div className="flex items-center gap-4 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <span className="relative inline-flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <span
              className="absolute inset-0 rounded-full bg-amber-300/50 motion-safe:animate-ping"
              aria-hidden="true"
            />
            <Radar className="relative size-6" aria-hidden="true" />
          </span>
          <div>
            <p className="font-bold text-amber-900">Finding the nearest rider…</p>
            <p className="text-sm text-amber-800/80">
              You&apos;ll see their name and number here the moment one accepts.
            </p>
          </div>
        </div>
      ) : null}

      {/* Delivery code */}
      {parcel.deliveryOtp && parcel.status !== "DELIVERED" && parcel.status !== "CANCELLED" && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-200">
          <KeyRound className="size-6 shrink-0 text-brand-600" aria-hidden="true" />
          <div className="min-w-[10rem] flex-1">
            <p className="text-sm font-semibold text-navy-900">Delivery code</p>
            <p className="text-xs text-navy-900/60">
              Give it to the receiver. The rider needs it to finish.
            </p>
          </div>
          <span className="ml-auto font-mono text-3xl font-bold tracking-[0.3em] text-brand-600">
            {parcel.deliveryOtp}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="grid min-w-0 content-start gap-5">
          <div className="rounded-2xl bg-white p-4 ring-1 ring-navy-900/8">
            <StatusTimeline parcel={parcel} riderName={parcel.rider?.name.split(" ")[0]} />
          </div>
          <dl className="grid gap-3 rounded-2xl bg-white p-4 text-sm ring-1 ring-navy-900/8">
            <Stop
              label="From"
              name={parcel.pickup.name}
              line={`${parcel.pickup.address}, ${parcel.pickup.postcode}`}
              dot="bg-navy-900"
            />
            <Stop
              label="To"
              name={`${parcel.drop.name} · ${parcel.drop.phone}`}
              line={`${parcel.drop.address}, ${parcel.drop.postcode}`}
              dot="bg-brand-600"
            />
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-navy-900/8 pt-3 text-navy-900/70">
              <span>{PARCEL_TYPE_LABEL[parcel.parcelType]}</span>
              <span>{formatWeight(parcel.weightGrams)}</span>
              <span>~{formatKm(parcel.distanceKm)}</span>
              <span className="font-semibold text-emerald-700">
                Delivery {formatPence(parcel.deliveryChargePence, { freeLabel: "free" })}
              </span>
              {parcel.codPence > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-navy-900">
                  <Banknote className="size-4" aria-hidden="true" /> Collect{" "}
                  {formatPence(parcel.codPence)}
                </span>
              )}
            </div>
          </dl>
        </div>

        {parcel.rider ? (
          <ChatPanel
            parcelId={parcel.id}
            meId={meId}
            open={active}
            otherName={parcel.rider.name.split(" ")[0] ?? "your rider"}
          />
        ) : (
          <div className="hidden rounded-2xl bg-cool-grey p-6 text-center text-sm text-navy-900/50 ring-1 ring-navy-900/8 lg:flex lg:items-center lg:justify-center">
            {parcel.status === "CANCELLED"
              ? "This parcel was cancelled."
              : "Chat with your rider opens once one accepts the job."}
          </div>
        )}
      </div>

      {isCancellable(parcel.status) && (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            onClick={cancel}
            disabled={cancelling}
            className="text-brand-700 hover:bg-brand-50"
          >
            {cancelling ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <XCircle aria-hidden="true" />
            )}
            Cancel parcel
          </Button>
        </div>
      )}
    </div>
  );
}

function Stop({
  label,
  name,
  line,
  dot,
}: {
  label: string;
  name: string;
  line: string;
  dot: string;
}) {
  return (
    <div className="flex gap-3">
      <span aria-hidden="true" className={`mt-1.5 size-2.5 shrink-0 rounded-full ${dot}`} />
      <div className="min-w-0">
        <dt className="text-xs font-semibold text-navy-900/50 uppercase">{label}</dt>
        <dd className="font-semibold break-words text-navy-900">{name}</dd>
        <dd className="break-words text-navy-900/65">{line}</dd>
      </div>
    </div>
  );
}
