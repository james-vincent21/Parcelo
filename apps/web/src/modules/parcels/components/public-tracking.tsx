"use client";

import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, Search } from "lucide-react";
import type { PublicTracking as Tracking } from "@parcelo/shared";
import { api, errorMessage } from "@/lib/api/client";
import { StatusBadge } from "./status-badge";
import { StatusTimeline } from "./status-timeline";

/** Track any parcel by its code: status and journey, without personal details. */
export function PublicTracking({ initialCode }: { initialCode?: string | null }) {
  const [code, setCode] = useState(initialCode ?? "");
  const [result, setResult] = useState<Tracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const look = async (value: string) => {
    const clean = value.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api<Tracking>(`/track/${encodeURIComponent(clean)}`));
    } catch (err) {
      setResult(null);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialCode) void Promise.resolve().then(() => look(initialCode));
  }, [initialCode]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void look(code);
  };

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-5">
      <form
        onSubmit={submit}
        className="flex gap-2 rounded-full bg-white p-1.5 shadow-lg ring-1 ring-navy-900/10"
      >
        <label htmlFor="track-code" className="sr-only">
          Tracking code
        </label>
        <input
          id="track-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="PCL-8F3K2Q"
          autoCapitalize="characters"
          className="h-12 min-w-0 flex-1 rounded-full bg-transparent px-3.5 font-mono text-base tracking-wider text-navy-900 uppercase outline-none placeholder:text-navy-900/30 sm:px-5 sm:text-lg"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-brand-600 px-4 font-semibold text-white hover:bg-brand-700 disabled:opacity-60 sm:px-6"
        >
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}
          Track
        </button>
      </form>

      {error && (
        <p className="rounded-2xl bg-brand-50 p-4 text-center text-brand-800 ring-1 ring-brand-200">
          {error}
        </p>
      )}

      {result && (
        <div className="grid grid-cols-1 gap-5 rounded-[1.75rem] bg-white p-5 shadow-[0_24px_60px_-34px_rgba(13,25,51,0.3)] ring-1 ring-navy-900/8 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-xl font-bold tracking-wider break-all text-navy-900 sm:text-2xl">
                {result.trackingCode}
              </p>
              <p className="text-sm text-navy-900/60">
                {result.pickupArea} → {result.dropArea}
                {result.riderFirstName && ` · Rider: ${result.riderFirstName}`}
              </p>
            </div>
            <StatusBadge status={result.status} className="text-sm" />
          </div>
          <StatusTimeline parcel={result} riderName={result.riderFirstName} />
          <p className="text-xs text-navy-900/50">
            Sent this parcel? Log in to see your rider&apos;s number, chat and the delivery code.
          </p>
        </div>
      )}
    </div>
  );
}
