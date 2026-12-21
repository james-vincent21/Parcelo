"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, MessageCircle, SendHorizontal } from "lucide-react";
import { toast } from "react-toastify";
import { CHAT_MAX_LENGTH, SOCKET_EVENTS, type ChatMessage } from "@parcelo/shared";
import { api, errorMessage } from "@/lib/api/client";
import { getSocket, useSocketEvent, useSocketReconnect } from "@/lib/socket";
import { openChats, unread } from "@/lib/unread";
import { cn } from "@/lib/utils";
import { formatTime } from "../lib/format";

/**
 * Live chat about one parcel, between its customer and its rider. Messages
 * are sent over REST and arrive for everyone over Socket.IO.
 */
export function ChatPanel({
  parcelId,
  meId,
  open,
  otherName,
  className,
}: {
  parcelId: string;
  meId: string;
  /** False once the job is over: the history stays, sending stops. */
  open: boolean;
  otherName: string;
  className?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const add = useCallback((incoming: ChatMessage[]) => {
    setMessages((current) => {
      const byId = new Map((current ?? []).map((m) => [m.id, m]));
      for (const message of incoming) byId.set(message.id, message);
      return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at));
    });
  }, []);

  const load = useCallback(async () => {
    try {
      // Loading the messages marks them read on the server.
      add(await api<ChatMessage[]>(`/parcels/${parcelId}/messages`));
      unread.clearChat(parcelId);
    } catch (error) {
      setMessages((current) => current ?? []);
      toast.error(errorMessage(error));
    }
  }, [add, parcelId]);

  useEffect(() => {
    void Promise.resolve().then(load);
    const socket = getSocket();
    const join = () => socket.emit(SOCKET_EVENTS.PARCEL_JOIN, parcelId);
    join();
    socket.on("connect", join);
    return () => {
      socket.off("connect", join);
      socket.emit(SOCKET_EVENTS.PARCEL_LEAVE, parcelId);
    };
  }, [load, parcelId]);

  // Read while open: a message that arrives here is read at once, or when
  // the person comes back to the tab.
  const markRead = useCallback(() => {
    unread.clearChat(parcelId);
    void api(`/parcels/${parcelId}/messages/read`, { method: "POST" }).catch(() => undefined);
  }, [parcelId]);

  useEffect(() => {
    openChats.add(parcelId);
    const onVisible = () => {
      if (document.visibilityState === "visible" && unread.chatFor(parcelId) > 0) markRead();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      openChats.delete(parcelId);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [parcelId, markRead]);

  useSocketEvent<ChatMessage>(SOCKET_EVENTS.CHAT_MESSAGE, (message) => {
    if (message.parcelId !== parcelId) return;
    add([message]);
    if (message.senderId !== meId && document.visibilityState === "visible") markRead();
  });
  useSocketReconnect(() => void load());

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages?.length]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      add([
        await api<ChatMessage>(`/parcels/${parcelId}/messages`, { method: "POST", body: { body } }),
      ]);
      setDraft("");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label={`Chat with ${otherName}`}
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl bg-cool-grey ring-1 ring-navy-900/8",
        className,
      )}
    >
      <header className="flex items-center gap-2 border-b border-navy-900/8 bg-white px-4 py-3">
        <MessageCircle className="size-4 text-brand-600" aria-hidden="true" />
        <h3 className="text-sm font-bold text-navy-900">Chat with {otherName}</h3>
      </header>

      <div
        ref={listRef}
        className="flex h-64 flex-col gap-2 overflow-y-auto px-3 py-3"
        aria-live="polite"
      >
        {messages === null && (
          <div className="m-auto text-navy-900/40">
            <LoaderCircle className="size-5 animate-spin" aria-label="Loading messages" />
          </div>
        )}
        {messages?.length === 0 && (
          <p className="m-auto max-w-56 text-center text-sm text-navy-900/50">
            {open ? `No messages yet. Say hello to ${otherName}.` : "No messages."}
          </p>
        )}
        {messages?.map((message) => {
          const mine = message.senderId === meId;
          return (
            <div
              key={message.id}
              className={cn("flex flex-col", mine ? "items-end" : "items-start")}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-3.5 py-2 text-[15px] leading-snug break-words whitespace-pre-wrap",
                  mine
                    ? "rounded-br-md bg-navy-900 text-white"
                    : "rounded-bl-md bg-white text-navy-900 ring-1 ring-navy-900/8",
                )}
              >
                {message.body}
              </div>
              <span className="mt-0.5 px-1 text-[11px] text-navy-900/45">
                {message.partnerFrom
                  ? // Sent from a partner's app (Partner API): who on their side wrote it.
                    `${message.senderName} · ${message.partnerFrom === "customer" ? "Customer" : "Pickup"}`
                  : mine
                    ? "You"
                    : message.senderRole === "admin"
                      ? `${message.senderName} (Parcelo)`
                      : message.senderName}{" "}
                · {formatTime(message.at)}
              </span>
            </div>
          );
        })}
      </div>

      {open ? (
        <form
          onSubmit={send}
          className="flex items-end gap-2 border-t border-navy-900/8 bg-white p-2.5"
        >
          <label htmlFor={`chat-${parcelId}`} className="sr-only">
            Message
          </label>
          <textarea
            id={`chat-${parcelId}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            rows={1}
            maxLength={CHAT_MAX_LENGTH}
            placeholder="Write a message…"
            className="max-h-28 min-h-10 flex-1 resize-none rounded-xl bg-cool-grey px-3 py-2.5 text-[15px] text-navy-900 outline-none placeholder:text-navy-900/40 focus:ring-2 focus:ring-navy-500"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:opacity-40"
          >
            {sending ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <SendHorizontal className="size-4" />
            )}
          </button>
        </form>
      ) : (
        <p className="border-t border-navy-900/8 bg-white px-4 py-3 text-center text-xs text-navy-900/50">
          This job has finished, so the chat is closed.
        </p>
      )}
    </section>
  );
}
