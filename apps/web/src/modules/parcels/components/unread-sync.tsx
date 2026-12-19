"use client";

import { useCallback, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import { SOCKET_EVENTS, type ChatMessage } from "@parcelo/shared";
import { api } from "@/lib/api/client";
import { useSession } from "@/lib/auth-client";
import { useSocketEvent, useSocketReconnect } from "@/lib/socket";
import { openChats, unread, useUnread } from "@/lib/unread";
import { useTitleBadge } from "@/lib/use-title-badge";

/**
 * Keeps the unread counts for a signed-in customer or rider: chat messages
 * from the other person (loaded, then counted live over Socket.IO), and puts
 * the total in the browser tab's title. Renders nothing.
 */
export function UnreadSync() {
  const { data } = useSession();
  if (!data || data.user.role === "admin") return null;
  return <Sync key={data.user.id} meId={data.user.id} />;
}

function Sync({ meId }: { meId: string }) {
  const { total } = useUnread();
  useTitleBadge(total);
  const seen = useRef(new Set<string>());

  const load = useCallback(
    () =>
      api<Record<string, number>>("/parcels/chat/unread").then(
        (chat) => {
          for (const id of openChats) delete chat[id];
          unread.setChat(chat);
        },
        () => undefined,
      ),
    [],
  );

  useEffect(() => {
    void Promise.resolve().then(load);
    return () => unread.reset();
  }, [load]);
  useSocketReconnect(() => void load());

  useSocketEvent<ChatMessage>(SOCKET_EVENTS.CHAT_MESSAGE, (message) => {
    // The same message can arrive twice (the parcel's room and our own).
    if (message.senderId === meId || seen.current.has(message.id)) return;
    seen.current.add(message.id);
    if (openChats.has(message.parcelId) && document.visibilityState === "visible") return;
    unread.addChat(message.parcelId);
    if (!openChats.has(message.parcelId)) {
      toast.info(`${message.senderName}: ${message.body.slice(0, 80)}`, {
        toastId: `chat:${message.id}`,
      });
    }
  });

  return null;
}
