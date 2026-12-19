"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { SOCKET_EVENTS } from "@parcelo/shared";
import { api, errorMessage } from "@/lib/api/client";
import { useSocketEvent, useSocketReconnect } from "@/lib/socket";

/**
 * Loads an admin API path and loads it again whenever the server says the
 * board changed (ADMIN_SYNC), a parcel moved, a support message came, or
 * the socket reconnects.
 * Bursts of nudges are folded into one fetch.
 */
export function useAdminData<T>(path: string, { live = true }: { live?: boolean } = {}) {
  const [data, setData] = useState<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(
    () =>
      api<T>(path).then(setData, (error: unknown) => {
        toast.error(errorMessage(error), { toastId: `admin:${path}` });
      }),
    [path],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const nudge = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void load(), 400);
  }, [load]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useSocketEvent(SOCKET_EVENTS.ADMIN_SYNC, nudge, live);
  useSocketEvent(SOCKET_EVENTS.PARCEL_UPDATE, nudge, live);
  useSocketEvent(SOCKET_EVENTS.SUPPORT_MESSAGE, nudge, live);
  useSocketReconnect(nudge, live);

  return { data, reload: load };
}

/** POST/PUT an admin action, toast the outcome, and say whether it worked. */
export async function adminAction(
  path: string,
  body: unknown,
  success: string,
  method: "POST" | "PUT" = "POST",
): Promise<boolean> {
  try {
    await api(path, { method, body });
    toast.success(success);
    return true;
  } catch (error) {
    toast.error(errorMessage(error));
    return false;
  }
}

export const timeAgo = (iso: string, now = Date.now()) => {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86_400)} d ago`;
};

export const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
