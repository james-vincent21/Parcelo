"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Clock3, LoaderCircle, LocateFixed, MapPin, Power, Settings2, X } from "lucide-react";
import { toast } from "react-toastify";
import {
  LIVE_FRESH_SECONDS,
  LIVE_LAST_SEEN_MINUTES,
  ONLINE_HOURS,
  type GoOnlineInput,
  type RiderLive,
} from "@parcelo/shared";
import { api, errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { askForJobAlerts } from "../lib/use-offer-alert";

const HOURS = [1, 2, 4, 6, 8, 12] as const;

function timeLeft(iso: string, now: number): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "ending now";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m left` : `${m} min left`;
}

/**
 * Online / offline, in the dashboard header. Going online asks where the
 * rider will be (a postcode, which works with the page closed, or live GPS
 * while it's open) and for how long; when that time is up they go offline by
 * themselves and get an email.
 */
export function PresencePanel({
  live,
  approved,
  hasPhone,
  gps,
  onChange,
}: {
  live: RiderLive | null;
  approved: boolean;
  hasPhone: boolean;
  gps: string;
  onChange: (live: RiderLive) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const online = !!live && live.state !== "OFFLINE";

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const goOffline = async () => {
    setBusy(true);
    try {
      onChange(await api<RiderLive>("/riders/me/offline", { method: "POST" }));
      toast.info("You're offline. No new jobs until you go online again.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const disabledReason = !approved ? "after approval" : !hasPhone ? "add your phone first" : null;

  return (
    <div className="flex flex-col gap-3 lg:items-end">
      {online ? (
        <div className="grid gap-2 rounded-3xl bg-emerald-500/15 p-4 ring-1 ring-emerald-300/30 lg:min-w-80">
          <p className="flex items-center gap-2 font-semibold text-emerald-200">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
              <span className="relative inline-flex size-2.5 rounded-full bg-emerald-400" />
            </span>
            {live.state === "BUSY" ? "Online · on a job" : "Online · waiting for jobs"}
          </p>
          <p className="flex items-center gap-2 text-sm text-white/75">
            {live.location?.mode === "fixed" ? (
              <>
                <MapPin className="size-4" aria-hidden="true" /> Waiting at {live.location.label}
              </>
            ) : (
              <>
                <LocateFixed className="size-4" aria-hidden="true" />
                {gps === "on" ? (
                  "Live GPS · on, jobs follow you"
                ) : gps === "denied" ? (
                  "Live GPS blocked: allow location for this site"
                ) : live.location ? (
                  <LastSeen at={live.location.updatedAt} now={now} />
                ) : (
                  "Live GPS · waiting for your location…"
                )}
              </>
            )}
          </p>
          <SpotEditor
            current={live.location?.mode === "fixed" ? live.location.label : null}
            onChange={onChange}
          />
          {live.onlineUntil && (
            <p className="flex items-center gap-2 text-sm text-white/75">
              <Clock3 className="size-4" aria-hidden="true" />
              Until{" "}
              {new Date(live.onlineUntil).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              · {timeLeft(live.onlineUntil, now)}
            </p>
          )}
          <div className="mt-1 flex gap-2">
            <button
              type="button"
              onClick={() => dialog.current?.showModal()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/20"
            >
              <Settings2 className="size-4" aria-hidden="true" /> Change time
            </button>
            <button
              type="button"
              onClick={goOffline}
              disabled={busy || live.state === "BUSY"}
              title={live.state === "BUSY" ? "Finish your job first" : undefined}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-navy-900 hover:bg-white/90 disabled:opacity-50"
            >
              {busy ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Power className="size-4" />
              )}{" "}
              Go offline
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={!!disabledReason || !live}
          onClick={() => dialog.current?.showModal()}
          className="inline-flex h-14 items-center gap-3 rounded-full bg-white/10 py-2 pr-5 pl-2 text-left font-semibold text-white ring-1 ring-white/20 transition-colors hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="relative inline-flex h-10 w-[4.25rem] items-center rounded-full bg-navy-950/60 p-1">
            <span className="size-8 rounded-full bg-white shadow" />
          </span>
          {disabledReason ? `Go online (${disabledReason})` : "Go online"}
        </button>
      )}

      <GoOnlineDialog
        ref={dialog}
        current={live}
        onDone={(next) => {
          onChange(next);
          dialog.current?.close();
        }}
      />
    </div>
  );
}

function GoOnlineDialog({
  ref,
  current,
  onDone,
}: {
  ref: React.RefObject<HTMLDialogElement | null>;
  current: RiderLive | null;
  onDone: (live: RiderLive) => void;
}) {
  const [mode, setMode] = useState<"fixed" | "live">(current?.location?.mode ?? "live");
  const [postcode, setPostcode] = useState(current?.location?.label ?? "");
  const [hours, setHours] = useState<number>(ONLINE_HOURS.default);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const body: GoOnlineInput = mode === "fixed" ? { mode, postcode, hours } : { mode, hours };
    askForJobAlerts();
    setBusy(true);
    try {
      const live = await api<RiderLive>("/riders/me/online", { method: "POST", body });
      toast.success(
        `You're online for ${hours} hour${hours === 1 ? "" : "s"}. ${mode === "fixed" ? "You can close this page: we email you when a job comes in, and you have 2 minutes to accept." : "Keep this page open for live GPS."}`,
      );
      onDone(live);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="go-online-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[1.75rem] p-0 text-navy-900 shadow-2xl backdrop:bg-navy-950/60 backdrop:backdrop-blur-sm open:motion-safe:animate-fade-up"
    >
      <form onSubmit={submit} className="grid gap-5 p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="go-online-title" className="text-xl font-bold">
              {current && current.state !== "OFFLINE" ? "Change where and how long" : "Go online"}
            </h2>
            <p className="mt-1 text-sm text-navy-900/60">
              The nearest jobs are offered to you while you&apos;re online.
            </p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Close"
            className="rounded-full p-2 text-navy-900/50 hover:bg-navy-50"
          >
            <X className="size-5" />
          </button>
        </div>

        <fieldset className="grid gap-2.5">
          <legend className="mb-2 text-sm font-semibold">Where will you be?</legend>
          <Choice
            checked={mode === "live"}
            onSelect={() => setMode("live")}
            icon={LocateFixed}
            title="Use my live location (best)"
            detail="Jobs follow you wherever you ride. Keep this page open; the screen stays on."
          />
          <Choice
            checked={mode === "fixed"}
            onSelect={() => setMode("fixed")}
            icon={MapPin}
            title="I'll wait at one place"
            detail="If you can't keep the page open. You must update it when you move."
          />
          {mode === "fixed" && (
            <input
              required
              aria-label="Postcode or area where you'll wait"
              placeholder="e.g. SW1A 2AA or Gulshan 1, Dhaka"
              minLength={2}
              maxLength={80}
              value={postcode}
              onChange={(event) => setPostcode(event.target.value)}
              className="ml-11 h-11 rounded-xl bg-cool-grey px-4 ring-1 ring-navy-900/10 outline-none focus:ring-2 focus:ring-navy-500"
            />
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">For how long?</legend>
          <div className="grid grid-cols-6 gap-1.5">
            {HOURS.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHours(h)}
                aria-pressed={hours === h}
                className={cn(
                  "h-11 rounded-xl text-sm font-semibold ring-1 transition-colors",
                  hours === h
                    ? "bg-navy-900 text-white ring-navy-900"
                    : "bg-white ring-navy-900/12 hover:ring-navy-900/30",
                )}
              >
                {h}h
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-navy-900/55">
            When the time is up you go offline by yourself and we email you. Go online again
            whenever you like.
          </p>
        </fieldset>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-emerald-500 font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
        >
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Power className="size-4" />}
          {current && current.state !== "OFFLINE" ? "Save" : `Go online for ${hours}h`}
        </button>
      </form>
    </dialog>
  );
}

function Choice({
  checked,
  onSelect,
  icon: Icon,
  title,
  detail,
}: {
  checked: boolean;
  onSelect: () => void;
  icon: typeof MapPin;
  title: string;
  detail: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 ring-1 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-navy-500",
        checked ? "bg-navy-50 ring-navy-900/30" : "ring-navy-900/10 hover:bg-cool-grey",
      )}
    >
      <input
        type="radio"
        name="presence-mode"
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      <span
        className={cn(
          "inline-flex size-8 shrink-0 items-center justify-center rounded-full",
          checked ? "bg-navy-900 text-white" : "bg-cool-grey text-navy-900/60",
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-navy-900/60">{detail}</span>
      </span>
    </label>
  );
}

/**
 * "Update location": the rider types the postcode where they are now. Only
 * the place changes; they stay online until the same time.
 */
function SpotEditor({
  current,
  onChange,
}: {
  current: string | null;
  onChange: (live: RiderLive) => void;
}) {
  const [open, setOpen] = useState(false);
  const [postcode, setPostcode] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const live = await api<RiderLive>("/riders/me/spot", { method: "POST", body: { postcode } });
      onChange(live);
      toast.success(`Location updated: you're at ${live.location?.label ?? postcode.trim()}.`);
      setOpen(false);
      setPostcode("");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-emerald-200 underline-offset-4 hover:underline"
      >
        <MapPin className="size-4" aria-hidden="true" />
        {current ? "Update location" : "Use a postcode or area instead of GPS"}
      </button>
    );
  }

  return (
    <form onSubmit={save} className="flex flex-wrap items-center gap-2">
      <label htmlFor="rider-spot" className="sr-only">
        Postcode or area where you are now
      </label>
      <input
        id="rider-spot"
        required
        autoFocus
        minLength={2}
        maxLength={80}
        placeholder={current ?? "SW1A 1AA or Gulshan 1, Dhaka"}
        value={postcode}
        onChange={(event) => setPostcode(event.target.value)}
        className="h-10 w-56 rounded-full bg-white px-4 text-sm text-navy-900 outline-none focus:ring-2 focus:ring-emerald-300"
      />
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
      >
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <MapPin className="size-4" />}{" "}
        Save
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Cancel"
        className="rounded-full p-2 text-white/60 hover:bg-white/10"
      >
        <X className="size-4" />
      </button>
    </form>
  );
}

/** Live GPS went quiet (page closed, phone locked): how long ago, and what that means. */
function LastSeen({ at, now }: { at: string; now: number }) {
  const seconds = Math.max(0, (now - new Date(at).getTime()) / 1000);
  if (seconds < LIVE_FRESH_SECONDS) return <>Live GPS · on</>;
  const minutes = Math.floor(seconds / 60);
  const ago = minutes < 1 ? "under a minute" : `${minutes} min`;
  return seconds < LIVE_LAST_SEEN_MINUTES * 60 ? (
    <>GPS paused {ago} ago: jobs still come by email for a few minutes. Open this page to resume.</>
  ) : (
    <>GPS lost {ago} ago: no jobs until you open this page again.</>
  );
}
