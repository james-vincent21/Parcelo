import { Check, X } from "lucide-react";
import type { ParcelStatus } from "@parcelo/shared";
import { cn } from "@/lib/utils";
import { formatDateTime } from "../lib/format";

type Times = {
  status: ParcelStatus;
  createdAt: string;
  assignedAt: string | null;
  pickedUpAt: string | null;
  inTransitAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
};

/** The parcel's journey, step by step, with the time of each step reached. */
export function StatusTimeline({
  parcel,
  riderName,
}: {
  parcel: Times;
  riderName?: string | null;
}) {
  const steps: { label: string; at: string | null }[] = [
    { label: "Booked", at: parcel.createdAt },
    {
      label: riderName ? `${riderName} accepted the job` : "Rider assigned",
      at: parcel.assignedAt,
    },
    { label: "Collected from sender", at: parcel.pickedUpAt },
    { label: "On the way", at: parcel.inTransitAt },
    { label: "Delivered", at: parcel.deliveredAt },
  ];
  const cancelled = parcel.status === "CANCELLED";
  const current = steps.findIndex((step) => !step.at);

  return (
    <ol className="grid gap-0">
      {steps.map((step, i) => {
        const done = !!step.at;
        const isCurrent = !cancelled && i === current;
        if (cancelled && !done) return null;
        return (
          <li key={step.label} className="relative flex gap-3.5 pb-5 last:pb-0">
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-7 bottom-0 left-[11px] w-0.5 rounded-full",
                done ? "bg-emerald-400" : "bg-navy-900/10",
                i === steps.length - 1 && "hidden",
              )}
            />
            <span
              className={cn(
                "relative inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                done && "bg-emerald-500 text-white",
                isCurrent &&
                  "bg-brand-50 text-brand-600 ring-2 ring-brand-600 motion-safe:animate-pulse",
                !done && !isCurrent && "bg-cool-grey text-navy-900/40",
              )}
            >
              {done ? <Check className="size-3.5" strokeWidth={3} aria-label="Done" /> : i + 1}
            </span>
            <div className="min-w-0 pt-0.5">
              <p
                className={cn(
                  "text-sm font-semibold",
                  done || isCurrent ? "text-navy-900" : "text-navy-900/45",
                )}
              >
                {step.label}
              </p>
              {step.at && <p className="text-xs text-navy-900/50">{formatDateTime(step.at)}</p>}
            </div>
          </li>
        );
      })}
      {cancelled && parcel.cancelledAt && (
        <li className="flex gap-3.5">
          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-900/70 text-white">
            <X className="size-3.5" strokeWidth={3} aria-label="Cancelled" />
          </span>
          <div className="pt-0.5">
            <p className="text-sm font-semibold text-navy-900">Cancelled</p>
            <p className="text-xs text-navy-900/50">{formatDateTime(parcel.cancelledAt)}</p>
          </div>
        </li>
      )}
    </ol>
  );
}
