import type { ParcelStatus } from "@parcelo/shared";

/** £12.50 from pence; "Free" for 0 when asked. */
export function formatPence(pence: number, { freeLabel }: { freeLabel?: string } = {}): string {
  if (pence === 0 && freeLabel) return freeLabel;
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

export function formatWeight(grams: number): string {
  return grams < 1000 ? `${grams} g` : `${(grams / 1000).toFixed(grams % 1000 === 0 ? 0 : 1)} kg`;
}

export function formatKm(km: number): string {
  const miles = km / 1.609344;
  return `${miles.toFixed(miles < 10 ? 1 : 0)} mi`;
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return new Intl.DateTimeFormat("en-GB", {
    ...(sameDay ? {} : { day: "numeric", month: "short" }),
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Colours for each status, for badges and dots. */
export const STATUS_TONE: Record<ParcelStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  ASSIGNED: "bg-sky-50 text-sky-800 ring-sky-200",
  PICKED_UP: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  IN_TRANSIT: "bg-violet-50 text-violet-800 ring-violet-200",
  DELIVERED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  CANCELLED: "bg-navy-50 text-navy-900/60 ring-navy-900/10",
};

/** "tel:" link from a UK phone number as typed. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
