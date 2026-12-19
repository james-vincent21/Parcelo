"use client";

import { useEffect, useState } from "react";
import { Banknote, Check, LoaderCircle, MapPin, Navigation, Package, X } from "lucide-react";
import { toast } from "react-toastify";
import { PARCEL_TYPE_LABEL, type RiderLive, type RiderOffer } from "@parcelo/shared";
import { TileMap } from "@/components/shared";
import { api, errorMessage } from "@/lib/api/client";
import { formatKm, formatPence, formatWeight } from "@/modules/parcels";

/**
 * A job offered to this rider: accept or decline before the timer runs out,
 * or it goes to the next nearest rider.
 */
export function OfferCard({
  offer,
  onChange,
  onRefresh,
}: {
  offer: RiderOffer;
  onChange: (live: RiderLive) => void;
  onRefresh: () => void;
}) {
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [total] = useState(() =>
    Math.max(1, (new Date(offer.expiresAt).getTime() - Date.now()) / 1000),
  );
  const [left, setLeft] = useState(total);

  useEffect(() => {
    const tick = () =>
      setLeft(Math.max(0, (new Date(offer.expiresAt).getTime() - Date.now()) / 1000));
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [offer.expiresAt]);

  const respond = async (action: "accept" | "decline") => {
    setBusy(action);
    try {
      const live = await api<RiderLive>(`/riders/me/offers/${offer.id}/${action}`, {
        method: "POST",
      });
      if (action === "accept")
        toast.success(`Job ${offer.parcel.trackingCode} is yours. Head to the pickup.`);
      onChange(live);
    } catch (error) {
      toast.error(errorMessage(error));
      onRefresh();
    } finally {
      setBusy(null);
    }
  };

  const seconds = Math.ceil(left);
  const ratio = Math.min(1, left / total);

  return (
    <section
      aria-labelledby="offer-title"
      className="relative overflow-hidden rounded-[1.75rem] bg-white p-6 shadow-[0_30px_70px_-30px_rgba(16,185,129,0.55)] ring-2 ring-emerald-400 motion-safe:animate-pop-in sm:p-7"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1.5 origin-left bg-emerald-500 transition-transform duration-300 ease-linear"
        style={{ transform: `scaleX(${ratio})` }}
      />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-emerald-700 uppercase">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
              <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
            </span>
            New job for you
          </p>
          <h2 id="offer-title" className="mt-1 text-2xl font-bold text-navy-900">
            {offer.parcel.pickupArea} → {offer.parcel.dropArea}
          </h2>
          <p className="mt-1 font-mono text-sm text-navy-900/55">{offer.parcel.trackingCode}</p>
        </div>
        <div
          className="grid size-16 place-items-center rounded-full text-xl font-bold text-navy-900 tabular-nums"
          style={{
            background: `conic-gradient(var(--color-emerald-500) ${ratio * 360}deg, var(--color-cool-grey, #eef1f6) 0deg)`,
          }}
          aria-label={`${seconds} seconds left to accept`}
          role="timer"
        >
          <span className="grid size-12 place-items-center rounded-full bg-white">{seconds}</span>
        </div>
      </div>

      <TileMap
        className="mt-5"
        radiusKm={offer.radiusKm}
        pins={[
          { ...offer.pickupAt, kind: "pickup", label: `Pickup · ${offer.parcel.pickupArea}` },
          ...(offer.riderAt ? [{ ...offer.riderAt, kind: "rider" as const, label: "You" }] : []),
        ]}
      />
      <p className="mt-2 text-xs text-navy-900/55">
        The circle is the area this job is offered in ({formatKm(offer.radiusKm)} around the
        pickup). Riders outside it never see it.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Fact icon={Navigation} label="To pickup" value={formatKm(offer.distanceToPickupKm)} />
        <Fact icon={MapPin} label="Trip" value={formatKm(offer.parcel.distanceKm)} />
        <Fact
          icon={Package}
          label={PARCEL_TYPE_LABEL[offer.parcel.parcelType]}
          value={formatWeight(offer.parcel.weightGrams)}
        />
        <Fact
          icon={Banknote}
          label="Cash to collect"
          value={offer.parcel.codPence > 0 ? formatPence(offer.parcel.codPence) : "None"}
        />
      </dl>

      <div className="mt-6 grid grid-cols-[1fr_auto] gap-3">
        <button
          type="button"
          onClick={() => respond("accept")}
          disabled={busy !== null || seconds === 0}
          className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-emerald-500 text-lg font-bold text-white shadow-lg shadow-emerald-500/30 transition-colors hover:bg-emerald-600 disabled:opacity-60"
        >
          {busy === "accept" ? (
            <LoaderCircle className="size-5 animate-spin" />
          ) : (
            <Check className="size-5" strokeWidth={3} />
          )}
          Accept job
        </button>
        <button
          type="button"
          onClick={() => respond("decline")}
          disabled={busy !== null || seconds === 0}
          className="inline-flex h-13 items-center justify-center gap-2 rounded-full px-6 font-semibold text-navy-900 ring-1 ring-navy-900/15 hover:bg-cool-grey disabled:opacity-60"
        >
          {busy === "decline" ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <X className="size-4" />
          )}
          Decline
        </button>
      </div>
    </section>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-cool-grey p-3">
      <dt className="flex items-center gap-1.5 text-xs font-semibold text-navy-900/55">
        <Icon className="size-3.5" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-0.5 font-bold text-navy-900">{value}</dd>
    </div>
  );
}
