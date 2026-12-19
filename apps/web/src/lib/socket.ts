"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { io, type Socket } from "socket.io-client";
import { env } from "@/config/env";

/**
 * One Socket.IO connection per tab, shared by every component. The server
 * only pushes (offers, status changes, chat); changes go through the REST
 * API. It signs in with the same session cookie.
 */
let socket: Socket | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;
let retryMs = 2_000;
const statusListeners = new Set<() => void>();
const tellStatus = () => statusListeners.forEach((listener) => listener());

export function getSocket(): Socket {
  if (!socket) {
    const s = io(env.socketUrl, {
      path: "/socket.io",
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
    socket = s;
    s.on("connect", () => {
      retryMs = 2_000;
      tellStatus();
    });
    s.on("disconnect", tellStatus);
    // Socket.IO retries a dropped line by itself, but not a refusal from the
    // server (no session yet, say, or the API restarting): retry that here,
    // slower each time, so live updates come back without a page reload.
    s.on("connect_error", () => {
      tellStatus();
      if (s.active || retry) return;
      retry = setTimeout(() => {
        retry = null;
        if (socket === s && !s.connected) s.connect();
      }, retryMs);
      retryMs = Math.min(retryMs * 2, 30_000);
    });
    watchWindow();
  }
  return socket;
}

/** Back to the tab, or back online: reconnect at once if the line is down. */
let watching = false;
function watchWindow() {
  if (watching || typeof window === "undefined") return;
  watching = true;
  const wake = () => {
    if (socket && !socket.connected && document.visibilityState === "visible") {
      retryMs = 2_000;
      socket.connect();
    }
  };
  window.addEventListener("focus", wake);
  window.addEventListener("online", wake);
  document.addEventListener("visibilitychange", wake);
}

/** Drops the connection (on sign-out), so the next person gets their own. */
export function closeSocket(): void {
  if (retry) clearTimeout(retry);
  retry = null;
  socket?.disconnect();
  socket = null;
  tellStatus();
}

/** True while the live connection is up (for a "Live" / "Reconnecting…" sign). */
export function useSocketConnected(): boolean {
  return useSyncExternalStore(
    (listener) => {
      getSocket();
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    () => socket?.connected ?? false,
    () => false,
  );
}

/** Runs `handler` for every `event` while the component is mounted. */
export function useSocketEvent<T = unknown>(
  event: string,
  handler: (payload: T) => void,
  enabled = true,
) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    const s = getSocket();
    const listener = (payload: T) => latest.current(payload);
    s.on(event, listener);
    return () => {
      s.off(event, listener);
    };
  }, [event, enabled]);
}

/** Runs `handler` each time the socket (re)connects: a cue to refetch. */
export function useSocketReconnect(handler: () => void, enabled = true) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    const s = getSocket();
    const listener = () => latest.current();
    s.on("connect", listener);
    return () => {
      s.off("connect", listener);
    };
  }, [enabled]);
}
