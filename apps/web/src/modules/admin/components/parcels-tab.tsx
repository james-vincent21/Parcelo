"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, ChevronDown, History, Phone, Search } from "lucide-react";
import {
  PARCEL_TRANSITIONS,
  PARCEL_TYPE_LABEL,
  STATUS_LABEL,
  type AdminParcel,
  type AdminRider,
  type ParcelStatus,
} from "@parcelo/shared";
import { api } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import {
  StatusBadge,
  formatDateTime,
  formatKm,
  formatPence,
  formatWeight,
  telHref,
} from "@/modules/parcels";
import { adminAction, useAdminData } from "../lib/use-admin-data";
import { Chips, Empty, Loading, Panel, SmallButton } from "./ui";

type Filter = "ALL" | "PENDING" | "ACTIVE" | "DELIVERED" | "CANCELLED";
const FILTER_STATUS: Record<Filter, ParcelStatus | null> = {
  ALL: null,
  PENDING: "PENDING",
  ACTIVE: null,
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
};

const OFFER_LABEL: Record<string, string> = {
  OFFERED: "Offered to a rider",
  ACCEPTED: "Rider accepted",
  DECLINED: "Rider declined",
  EXPIRED: "Offer ran out",
  WITHDRAWN: "Offer withdrawn",
};

type HistoryEvent = {
  kind: "STATUS" | "OFFER" | "ALERT";
  from: string | null;
  to: string;
  changedBy: { type: string; id: string | null };
  note?: string | null;
  at: string;
};

/** Every parcel: find one, give it a rider by hand, move its status, or read its history. */
export function ParcelsTab() {
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const status = FILTER_STATUS[filter];
  const path = `/admin/parcels?limit=200${status ? `&status=${status}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const { data, reload } = useAdminData<AdminParcel[]>(path);
  const { data: riders } = useAdminData<AdminRider[]>("/admin/riders");
  const [openId, setOpenId] = useState<string | null>(null);

  const shown =
    filter === "ACTIVE"
      ? data?.filter((p) => ["ASSIGNED", "PICKED_UP", "IN_TRANSIT"].includes(p.status))
      : data;

  const search = (event: FormEvent) => {
    event.preventDefault();
    setQ(query.trim());
  };

  return (
    <Panel
      title="Parcels"
      actions={
        <form onSubmit={search} className="flex items-center gap-2">
          <label className="relative">
            <span className="sr-only">Search by tracking code</span>
            <Search
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-navy-900/40"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="PCL-…, postcode or area"
              className="h-9 w-48 rounded-full bg-cool-grey pr-3 pl-9 text-sm ring-1 ring-navy-900/10 outline-none focus:ring-2 focus:ring-navy-500"
            />
          </label>
        </form>
      }
    >
      <div className="mb-4">
        <Chips
          value={filter}
          onChange={setFilter}
          options={[
            { id: "ALL", label: "All" },
            { id: "PENDING", label: "Waiting" },
            { id: "ACTIVE", label: "On the road" },
            { id: "DELIVERED", label: "Delivered" },
            { id: "CANCELLED", label: "Cancelled" },
          ]}
        />
      </div>

      {!shown ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty>No parcels match.</Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-2">
          {shown.map((parcel) => (
            <ParcelRow
              key={parcel.id}
              parcel={parcel}
              riders={riders ?? []}
              open={openId === parcel.id}
              onToggle={() => setOpenId((id) => (id === parcel.id ? null : parcel.id))}
              onChanged={() => void reload()}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ParcelRow({
  parcel,
  riders,
  open,
  onToggle,
  onChanged,
}: {
  parcel: AdminParcel;
  riders: AdminRider[];
  open: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  return (
    <li
      className={cn(
        "rounded-2xl ring-1 transition-colors",
        parcel.noRiderAlert ? "ring-red-300" : "ring-navy-900/8",
        open && "bg-cool-grey/50",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="grid w-full grid-cols-1 gap-2 p-4 text-left sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-4"
      >
        <span className="font-mono font-bold text-navy-900">{parcel.trackingCode}</span>
        <span className="min-w-0 text-sm text-navy-900/70">
          <span className="font-semibold text-navy-900">
            {parcel.pickup.postcode} → {parcel.drop.postcode}
          </span>
          {" · "}
          {parcel.customer?.name ?? "Unknown customer"}
          {parcel.rider && <> · Rider {parcel.rider.name}</>}
          {" · "}
          {formatDateTime(parcel.createdAt)}
        </span>
        <span className="flex items-center gap-2">
          {parcel.noRiderAlert && parcel.status === "PENDING" && (
            <AlertTriangle className="size-4 text-red-600" aria-label="Waiting too long" />
          )}
          <StatusBadge status={parcel.status} />
          <ChevronDown
            className={cn("size-4 text-navy-900/40 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </span>
      </button>
      {open && <ParcelDetails parcel={parcel} riders={riders} onChanged={onChanged} />}
    </li>
  );
}

function ParcelDetails({
  parcel,
  riders,
  onChanged,
}: {
  parcel: AdminParcel;
  riders: AdminRider[];
  onChanged: () => void;
}) {
  const [history, setHistory] = useState<HistoryEvent[] | null>(null);
  const [riderId, setRiderId] = useState("");
  const [busy, setBusy] = useState(false);
  const free = riders.filter((r) => r.status === "approved" && r.state === "AVAILABLE");
  const moves = PARCEL_TRANSITIONS[parcel.status].filter((s) => s !== "ASSIGNED");

  useEffect(() => {
    api<HistoryEvent[]>(`/admin/parcels/${parcel.id}/history`)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [parcel.id, parcel.status]);

  const run = async (work: () => Promise<boolean>) => {
    setBusy(true);
    if (await work()) onChanged();
    setBusy(false);
  };

  const move = (to: ParcelStatus) => {
    const note = to === "CANCELLED" ? prompt("Why is it cancelled? (the customer sees this)") : "";
    if (note === null) return;
    if (
      to !== "CANCELLED" &&
      !confirm(
        `Move ${parcel.trackingCode} to "${STATUS_LABEL[to]}"? This skips the rider's checks.`,
      )
    )
      return;
    void run(() =>
      adminAction(
        `/admin/parcels/${parcel.id}/status`,
        { to, note: note || undefined },
        `${parcel.trackingCode}: ${STATUS_LABEL[to]}.`,
      ),
    );
  };

  return (
    <div className="grid grid-cols-1 gap-4 border-t border-navy-900/8 p-4 lg:grid-cols-2">
      <div className="grid grid-cols-1 content-start gap-3 text-sm">
        <Stop title="Collect from" stop={parcel.pickup} />
        <Stop title="Deliver to" stop={parcel.drop} />
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-navy-900/65">
          <span>{PARCEL_TYPE_LABEL[parcel.parcelType]}</span>
          <span>{formatWeight(parcel.weightGrams)}</span>
          <span>{formatKm(parcel.distanceKm)}</span>
          <span>Charge {formatPence(parcel.deliveryChargePence, { freeLabel: "Free" })}</span>
          {parcel.codPence > 0 && (
            <span className="font-semibold text-navy-900">Cash {formatPence(parcel.codPence)}</span>
          )}
          {parcel.deliveryOtp && <span>Code {parcel.deliveryOtp}</span>}
        </p>
        {parcel.note && (
          <p className="rounded-xl bg-amber-50 p-3 text-amber-900">Note: {parcel.note}</p>
        )}
        {parcel.customer && (
          <p className="text-navy-900/65">
            Customer: <span className="font-semibold text-navy-900">{parcel.customer.name}</span> ·{" "}
            {parcel.customer.email}
          </p>
        )}
        {parcel.rider && (
          <p className="text-navy-900/65">
            Rider: <span className="font-semibold text-navy-900">{parcel.rider.name}</span>
            {parcel.rider.phone && (
              <a href={telHref(parcel.rider.phone)} className="ml-2 font-semibold text-emerald-700">
                {parcel.rider.phone}
              </a>
            )}
          </p>
        )}

        {parcel.status === "PENDING" && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 ring-1 ring-navy-900/8">
            <label htmlFor={`assign-${parcel.id}`} className="font-semibold text-navy-900">
              Give to
            </label>
            <select
              id={`assign-${parcel.id}`}
              value={riderId}
              onChange={(event) => setRiderId(event.target.value)}
              className="h-9 min-w-0 flex-1 rounded-full bg-cool-grey px-3 ring-1 ring-navy-900/10"
            >
              <option value="">
                {free.length ? "Choose a free rider…" : "No rider is online and free"}
              </option>
              {free.map((rider) => (
                <option key={rider.id} value={rider.id}>
                  {rider.name}
                  {rider.location?.label ? ` · ${rider.location.label}` : ""}
                </option>
              ))}
            </select>
            <SmallButton
              tone="good"
              disabled={!riderId || busy}
              onClick={() =>
                void run(() =>
                  adminAction(
                    `/admin/parcels/${parcel.id}/assign`,
                    { riderId },
                    "Rider assigned. They've been told.",
                  ),
                )
              }
            >
              Assign
            </SmallButton>
          </div>
        )}

        {moves.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-navy-900">Move to</span>
            {moves.map((to) => (
              <SmallButton
                key={to}
                tone={to === "CANCELLED" ? "bad" : "plain"}
                disabled={busy}
                onClick={() => move(to)}
              >
                {to === "CANCELLED" ? "Cancel parcel" : STATUS_LABEL[to]}
              </SmallButton>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-navy-900">
          <History className="size-4" aria-hidden="true" /> History
        </p>
        {history === null ? (
          <Loading />
        ) : history.length === 0 ? (
          <p className="text-sm text-navy-900/55">Nothing recorded yet.</p>
        ) : (
          <ol className="grid grid-cols-1 gap-1.5 text-sm">
            {history.map((event, i) => (
              <li
                key={i}
                className="flex gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-navy-900/6"
              >
                <span className="shrink-0 text-navy-900/50 tabular-nums">
                  {formatDateTime(event.at)}
                </span>
                <span className="min-w-0">
                  <span
                    className={cn(
                      "font-semibold",
                      event.kind === "ALERT" ? "text-red-700" : "text-navy-900",
                    )}
                  >
                    {event.kind === "OFFER"
                      ? (OFFER_LABEL[event.to] ?? `Offer ${event.to.toLowerCase()}`)
                      : event.kind === "ALERT"
                        ? "No rider alert"
                        : (STATUS_LABEL[event.to as ParcelStatus] ?? event.to)}
                  </span>
                  <span className="text-navy-900/55">
                    {" "}
                    · by {event.changedBy.type.toLowerCase()}
                  </span>
                  {event.note && <span className="block text-navy-900/60">{event.note}</span>}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Stop({ title, stop }: { title: string; stop: AdminParcel["pickup"] }) {
  return (
    <div>
      <p className="text-xs font-semibold text-navy-900/45 uppercase">{title}</p>
      <p className="font-semibold text-navy-900">{stop.name}</p>
      <p className="text-navy-900/65">
        {stop.address}, {stop.postcode}
      </p>
      <a
        href={telHref(stop.phone)}
        className="inline-flex items-center gap-1 font-semibold text-emerald-700"
      >
        <Phone className="size-3.5" aria-hidden="true" /> {stop.phone}
      </a>
    </div>
  );
}
