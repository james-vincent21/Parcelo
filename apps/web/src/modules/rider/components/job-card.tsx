"use client";

import { useState, type FormEvent } from "react";
import {
  Banknote,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  MapPin,
  Package,
  Phone,
  Truck,
} from "lucide-react";
import { toast } from "react-toastify";
import { PARCEL_TYPE_LABEL, riderNextStatus, type Parcel, type RiderLive } from "@parcelo/shared";
import { TileMap } from "@/components/shared";
import { ApiRequestError, api, errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import {
  ChatPanel,
  StatusBadge,
  StatusTimeline,
  formatKm,
  formatPence,
  formatWeight,
  telHref,
} from "@/modules/parcels";

const STEP_COPY = {
  PICKED_UP: { label: "I've collected the parcel", icon: Package },
  IN_TRANSIT: { label: "Start delivery", icon: Truck },
  DELIVERED: { label: "Mark as delivered", icon: CheckCircle2 },
} as const;

/** The rider's current job: where to go, who to call, the next step, and chat with the customer. */
export function JobCard({
  job,
  riderId,
  riderAt,
  onChange,
  onRefresh,
}: {
  job: Parcel;
  riderId: string;
  /** Where the rider is now, if known. */
  riderAt?: { lat: number; lng: number } | null;
  onChange: (live: RiderLive) => void;
  onRefresh: () => void;
}) {
  const next = riderNextStatus(job.status);
  const [busy, setBusy] = useState(false);
  const [otp, setOtp] = useState("");
  const [cash, setCash] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const collecting = job.status === "ASSIGNED";
  const stop = collecting ? job.pickup : job.drop;

  const step = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!next) return;
    setOtpError(null);
    setBusy(true);
    try {
      const body =
        next === "DELIVERED"
          ? { to: next, otp: otp.trim(), codCollected: job.codPence > 0 ? cash : undefined }
          : { to: next };
      const live = await api<RiderLive>(`/riders/me/jobs/${job.id}/status`, {
        method: "POST",
        body,
      });
      if (next === "DELIVERED")
        toast.success("Delivered. Nice work! You're free for the next job.");
      else if (next === "PICKED_UP")
        toast.success("Collected. Start the delivery when you're on your way.");
      onChange(live);
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        ["WRONG_OTP", "OTP_LOCKED", "INVALID_INPUT"].includes(error.code)
      ) {
        setOtpError(error.message);
      } else {
        toast.error(errorMessage(error));
        onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const Step = next ? STEP_COPY[next] : null;

  return (
    <section
      aria-labelledby="job-title"
      className="grid gap-6 rounded-[1.75rem] bg-white p-6 shadow-[0_24px_60px_-34px_rgba(13,25,51,0.3)] ring-1 ring-navy-900/8 motion-safe:animate-fade-up sm:p-8 lg:grid-cols-5"
    >
      <div className="grid content-start gap-5 lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">
              Current job
            </p>
            <h2 id="job-title" className="font-mono text-2xl font-bold text-navy-900">
              {job.trackingCode}
            </h2>
          </div>
          <StatusBadge status={job.status} />
        </div>

        {/* Where to go now */}
        <div className="rounded-2xl bg-navy-900 p-5 text-white">
          <p className="text-xs font-semibold tracking-wide text-brand-300 uppercase">
            {collecting ? "Go to pickup" : "Deliver to"}
          </p>
          <p className="mt-1 text-lg font-bold">{stop.name}</p>
          <p className="flex items-start gap-1.5 text-white/75">
            <MapPin className="mt-1 size-4 shrink-0" aria-hidden="true" />
            {stop.address}, {stop.postcode}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={telHref(stop.phone)}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-500 px-5 font-semibold hover:bg-emerald-600"
            >
              <Phone className="size-4" aria-hidden="true" /> Call{" "}
              {collecting ? "sender" : "receiver"}
            </a>
            <a
              href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(stop.postcode)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-semibold ring-1 ring-white/20 hover:bg-white/20"
            >
              <MapPin className="size-4" aria-hidden="true" /> Open map
            </a>
          </div>
        </div>

        <TileMap
          pins={[
            ...(collecting
              ? [
                  {
                    ...job.pickup,
                    kind: "pickup" as const,
                    label: `Pickup · ${job.pickup.postcode}`,
                  },
                ]
              : []),
            { ...job.drop, kind: "drop" as const, label: `Drop · ${job.drop.postcode}` },
            ...(!collecting
              ? [{ ...job.pickup, kind: "pickup" as const, label: "Collected" }]
              : []),
            ...(riderAt ? [{ ...riderAt, kind: "rider" as const, label: "You" }] : []),
          ]}
        />

        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Fact label="Parcel" value={PARCEL_TYPE_LABEL[job.parcelType]} />
          <Fact label="Weight" value={formatWeight(job.weightGrams)} />
          <Fact label="Trip" value={formatKm(job.distanceKm)} />
          <Fact
            label="Cash to collect"
            value={job.codPence > 0 ? formatPence(job.codPence) : "None"}
            strong={job.codPence > 0}
          />
        </dl>
        {job.note && (
          <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
            <span className="font-semibold">Note: </span>
            {job.note}
          </p>
        )}

        {/* Next step */}
        {next && Step && (
          <form onSubmit={step} className="grid gap-3">
            {next === "DELIVERED" && (
              <>
                <label className="grid gap-1.5">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                    <KeyRound className="size-4" aria-hidden="true" /> Delivery code from the
                    receiver
                  </span>
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="\d{4}"
                    maxLength={4}
                    placeholder="4 digits"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
                    aria-invalid={!!otpError}
                    className={cn(
                      "h-14 rounded-2xl bg-cool-grey px-5 text-center font-mono text-2xl tracking-[0.5em] ring-1 ring-navy-900/10 outline-none focus:ring-2 focus:ring-navy-500",
                      otpError && "ring-2 ring-red-400 motion-safe:animate-shake",
                    )}
                  />
                  {otpError && <span className="text-sm font-medium text-red-600">{otpError}</span>}
                </label>
                {job.codPence > 0 && (
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
                    <input
                      type="checkbox"
                      checked={cash}
                      onChange={(event) => setCash(event.target.checked)}
                      className="size-5 accent-emerald-600"
                    />
                    <Banknote className="size-5 text-amber-700" aria-hidden="true" />
                    <span className="font-semibold text-amber-900">
                      I collected {formatPence(job.codPence)} in cash
                    </span>
                  </label>
                )}
              </>
            )}
            <button
              type="submit"
              disabled={
                busy || (next === "DELIVERED" && (otp.length !== 4 || (job.codPence > 0 && !cash)))
              }
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-brand-600 text-lg font-bold text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700 disabled:opacity-50"
            >
              {busy ? (
                <LoaderCircle className="size-5 animate-spin" />
              ) : (
                <Step.icon className="size-5" />
              )}
              {Step.label}
            </button>
          </form>
        )}

        <StatusTimeline parcel={job} />
      </div>

      <ChatPanel
        parcelId={job.id}
        meId={riderId}
        open
        otherName="the customer"
        className="lg:col-span-2 lg:self-start"
      />
    </section>
  );
}

function Fact({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-2xl p-3",
        strong ? "bg-amber-50 ring-1 ring-amber-200" : "bg-cool-grey",
      )}
    >
      <dt className="text-xs font-semibold text-navy-900/55">{label}</dt>
      <dd className="mt-0.5 font-bold text-navy-900">{value}</dd>
    </div>
  );
}
