"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Boxes, ChevronDown, ChevronRight, PackagePlus } from "lucide-react";
import { toast } from "react-toastify";
import { SOCKET_EVENTS, type Parcel, type ParcelUpdateEvent } from "@parcelo/shared";
import { CountBadge, HopBox } from "@/components/shared";
import { api, errorMessage } from "@/lib/api/client";
import { useSocketEvent, useSocketReconnect } from "@/lib/socket";
import { useUnread } from "@/lib/unread";
import { cn } from "@/lib/utils";
import { formatDateTime } from "../lib/format";
import { BookingForm } from "./booking-form";
import { BookingSent } from "./booking-sent";
import { ParcelDetail } from "./parcel-detail";
import { StatusBadge } from "./status-badge";

export type Me = { id: string; name: string; phone: string | null };

/**
 * Ship & Track for a signed-in customer: book a delivery, see every parcel
 * with its live status, rider, delivery code and chat.
 */
export function CustomerShipTrack({ me, initialCode }: { me: Me; initialCode?: string | null }) {
  const [parcels, setParcels] = useState<Parcel[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sent, setSent] = useState<Parcel | null>(null);
  const [booking, setBooking] = useState(false);
  const news = useUnread();

  const load = useCallback(async () => {
    try {
      const list = await api<Parcel[]>("/parcels?limit=50");
      setParcels(list);
      setSelectedId((current) => {
        if (current && list.some((p) => p.id === current)) return current;
        const fromLink =
          initialCode && list.find((p) => p.trackingCode === initialCode.toUpperCase());
        return fromLink ? fromLink.id : (list[0]?.id ?? null);
      });
      if (list.length === 0) setBooking(true);
    } catch (error) {
      setParcels((current) => current ?? []);
      toast.error(errorMessage(error));
    }
  }, [initialCode]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  // Live: a status change anywhere refreshes the list (the detail with it).
  useSocketEvent<ParcelUpdateEvent>(SOCKET_EVENTS.PARCEL_UPDATE, (event) => {
    void load();
    if (event.status === "ASSIGNED") toast.info(`A rider accepted ${event.trackingCode}.`);
    if (event.status === "DELIVERED") toast.success(`${event.trackingCode} was delivered.`);
  });
  useSocketReconnect(() => void load());

  const replace = (parcel: Parcel) =>
    setParcels((list) => (list ?? []).map((p) => (p.id === parcel.id ? parcel : p)));

  const selected = parcels?.find((p) => p.id === selectedId) ?? null;

  // Phones: the list sits above the detail, so show the parcel that was tapped.
  const detailRef = useRef<HTMLDivElement>(null);
  const choose = (id: string) => {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() =>
        detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6">
      {/* Book */}
      <section className="rounded-[1.75rem] bg-white shadow-[0_24px_60px_-34px_rgba(13,25,51,0.3)] ring-1 ring-navy-900/8">
        <button
          type="button"
          onClick={() => setBooking((open) => !open)}
          aria-expanded={booking}
          className="flex w-full items-center gap-3 p-4 text-left sm:p-6"
        >
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
            <PackagePlus className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold text-navy-900">Send a parcel</span>
            <span className="block text-sm text-navy-900/55">
              Same-day, collected by the nearest rider.
            </span>
          </span>
          <ChevronDown
            className={cn("size-5 text-navy-900/40 transition-transform", booking && "rotate-180")}
            aria-hidden="true"
          />
        </button>
        {booking && (
          <div className="border-t border-navy-900/8 p-4 sm:p-6">
            <BookingForm
              defaults={{ name: me.name, phone: me.phone }}
              onBooked={(parcel) => {
                setSent(parcel);
                setParcels((list) => [parcel, ...(list ?? [])]);
                setSelectedId(parcel.id);
                setBooking(false);
              }}
            />
          </div>
        )}
      </section>

      {/* Parcels */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="min-w-0 rounded-[1.75rem] bg-white p-3 ring-1 ring-navy-900/8 lg:self-start">
          <h2 className="flex items-center gap-2 px-3 pt-2 pb-3 text-lg font-bold text-navy-900">
            <Boxes className="size-5 text-brand-600" aria-hidden="true" /> Your parcels
          </h2>
          {parcels === null ? (
            <div className="grid gap-2 p-1" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl bg-cool-grey" />
              ))}
            </div>
          ) : parcels.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-8 text-center">
              <HopBox />
              <p className="mt-6 font-semibold text-navy-900">No parcels yet</p>
              <p className="mt-1 text-sm text-navy-900/55">Book your first delivery above.</p>
            </div>
          ) : (
            <ul className="grid max-h-[22rem] grid-cols-1 gap-1 overflow-y-auto lg:max-h-[32rem]">
              {parcels.map((parcel) => (
                <li key={parcel.id}>
                  <button
                    type="button"
                    onClick={() => choose(parcel.id)}
                    aria-current={parcel.id === selectedId}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors",
                      parcel.id === selectedId
                        ? "bg-navy-50 ring-1 ring-navy-900/10"
                        : "hover:bg-cool-grey",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono text-sm font-bold text-navy-900">
                        {parcel.trackingCode}
                      </span>
                      <span className="block truncate text-xs text-navy-900/55">
                        To {parcel.drop.name} · {parcel.drop.postcode} ·{" "}
                        {formatDateTime(parcel.createdAt)}
                      </span>
                      <StatusBadge status={parcel.status} className="mt-1.5" />
                    </span>
                    <CountBadge count={news.chat[parcel.id] ?? 0} label="unread messages" />
                    <ChevronRight className="size-4 shrink-0 text-navy-900/30" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div
          ref={detailRef}
          className="min-w-0 scroll-mt-24 rounded-[1.75rem] bg-white p-4 ring-1 ring-navy-900/8 sm:p-6"
        >
          {selected ? (
            <ParcelDetail key={selected.id} parcel={selected} meId={me.id} onChange={replace} />
          ) : (
            <p className="py-16 text-center text-navy-900/50">
              {parcels?.length
                ? "Choose a parcel to see its details."
                : "Your parcel's live status, rider and chat will show here."}
            </p>
          )}
        </div>
      </section>
      {sent && <BookingSent parcel={sent} onDone={() => setSent(null)} />}
    </div>
  );
}
