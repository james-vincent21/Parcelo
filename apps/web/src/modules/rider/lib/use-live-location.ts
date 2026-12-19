"use client";

import { useEffect, useRef, useState } from "react";
import { LOCATION_INTERVAL_SECONDS } from "@parcelo/shared";
import { api } from "@/lib/api/client";

type Status = "off" | "waiting" | "on" | "denied" | "unsupported";

/**
 * Live GPS while the rider is online in "live" mode and this page is open:
 * the newest reading goes to the API at most every few seconds, stamped with
 * the time the phone took it (the API ignores late, older readings).
 * Browsers stop GPS in the background, so the screen is kept awake while
 * online; if the page is closed anyway, the last point counts for a few
 * minutes (see LIVE_LAST_SEEN_MINUTES).
 */
export function useLiveLocation(enabled: boolean): Status {
  const [status, setStatus] = useState<Exclude<Status, "off" | "unsupported">>("waiting");
  const lastSent = useRef(0);
  const supported = typeof navigator !== "undefined" && "geolocation" in navigator;

  useEffect(() => {
    if (!enabled || !supported) return;
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        setStatus("on");
        const now = Date.now();
        if (now - lastSent.current < LOCATION_INTERVAL_SECONDS * 1000) return;
        lastSent.current = now;
        void api("/riders/me/location", {
          method: "POST",
          body: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracyM: position.coords.accuracy,
            recordedAt: Math.round(position.timestamp),
          },
        }).catch(() => undefined);
      },
      (error) => setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "waiting"),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );

    // Keep the screen on while online: a locked phone stops sending GPS.
    // The browser drops the lock when the page is hidden, so ask again when
    // it comes back. Not every browser supports it; GPS works without.
    let lock: WakeLockSentinel | null = null;
    const keepAwake = () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      navigator.wakeLock.request("screen").then(
        (sentinel) => {
          lock = sentinel;
        },
        () => undefined,
      );
    };
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);

    return () => {
      navigator.geolocation.clearWatch(watch);
      document.removeEventListener("visibilitychange", keepAwake);
      void lock?.release().catch(() => undefined);
      setStatus("waiting");
    };
  }, [enabled, supported]);

  if (!enabled) return "off";
  return supported ? status : "unsupported";
}
