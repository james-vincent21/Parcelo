"use client";

import { useCallback, useEffect, useState } from "react";
import { SOCKET_EVENTS, type RiderLive } from "@parcelo/shared";
import { api } from "@/lib/api/client";
import { useSocketEvent, useSocketReconnect } from "@/lib/socket";

/**
 * The rider's live state (online, offer, job). The server pushes a nudge
 * over Socket.IO the moment anything changes; a slow poll covers a dropped
 * connection.
 */
export function useRiderLive() {
  const [live, setLive] = useState<RiderLive | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLive(await api<RiderLive>("/riders/me/live"));
    } catch {
      // Keep what we have; the next nudge or poll tries again.
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refresh);
    const timer = setInterval(() => void refresh(), 20_000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  useSocketEvent(SOCKET_EVENTS.RIDER_SYNC, () => void refresh());
  useSocketEvent(SOCKET_EVENTS.PARCEL_UPDATE, () => void refresh());
  useSocketReconnect(() => void refresh());

  return { live, setLive, refresh };
}
