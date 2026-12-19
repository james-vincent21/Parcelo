"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, SendHorizontal } from "lucide-react";
import { toast } from "react-toastify";
import { SOCKET_EVENTS, SUPPORT_MAX_LENGTH, type SupportMessage } from "@parcelo/shared";
import { api, errorMessage } from "@/lib/api/client";
import { useSocketEvent, useSocketReconnect } from "@/lib/socket";
import { cn } from "@/lib/utils";

export type SupportPush = { threadId: string; message: SupportMessage };

const time = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/**
 * One support conversation, for its owner ("user") or Parcelo staff
 * ("staff"). New messages arrive over Socket.IO; replies go over REST.
 */
export function SupportConversation({
  threadId,
  as,
  onSent,
  onRead,
  className,
}: {
  threadId: string;
  as: "user" | "staff";
  onSent?: () => void;
  /** After the conversation was read (opened, or a reply came in while open): recount. */
  onRead?: () => void;
  className?: string;
}) {
  const [messages, setMessages] = useState<SupportMessage[] | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const add = useCallback((incoming: SupportMessage[]) => {
    setMessages((current) => {
      const byId = new Map((current ?? []).map((m) => [m.id, m]));
      for (const message of incoming) byId.set(message.id, message);
      return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at));
    });
  }, []);

  const readRef = useRef(onRead);
  useEffect(() => {
    readRef.current = onRead;
  });

  // Loading the messages marks them read on the server.
  const load = useCallback(async () => {
    try {
      add(await api<SupportMessage[]>(`/support/threads/${threadId}/messages`));
      readRef.current?.();
    } catch (error) {
      setMessages((current) => current ?? []);
      toast.error(errorMessage(error));
    }
  }, [add, threadId]);

  // Each conversation mounts fresh (keyed by thread id).
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  useSocketEvent<SupportPush>(SOCKET_EVENTS.SUPPORT_MESSAGE, (push) => {
    if (push.threadId !== threadId) return;
    add([push.message]);
    // A reply from the other side, read here as it arrives.
    if (push.message.from !== as) void load();
  });
  useSocketReconnect(() => void load());

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try {
      add([
        await api<SupportMessage>(`/support/threads/${threadId}/messages`, {
          method: "POST",
          body: { body },
        }),
      ]);
      setDraft("");
      onSent?.();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const mine = (message: SupportMessage) => message.from === as;

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div
        ref={listRef}
        className="grid min-h-0 flex-1 content-start gap-2.5 overflow-y-auto p-4"
        aria-live="polite"
      >
        {messages === null ? (
          <LoaderCircle
            className="mx-auto my-8 size-6 animate-spin text-navy-900/30"
            aria-label="Loading"
          />
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "max-w-[85%] motion-safe:animate-fade-up",
                mine(message) ? "justify-self-end" : "justify-self-start",
              )}
            >
              <p className={cn("mb-0.5 text-xs text-navy-900/50", mine(message) && "text-right")}>
                {message.senderName} · {time(message.at)}
              </p>
              <p
                className={cn(
                  "rounded-2xl px-4 py-2.5 text-[15px] whitespace-pre-wrap",
                  mine(message)
                    ? "rounded-br-md bg-navy-900 text-white"
                    : "rounded-bl-md bg-cool-grey text-navy-900",
                )}
              >
                {message.body}
              </p>
            </div>
          ))
        )}
      </div>
      <form onSubmit={send} className="flex items-end gap-2 border-t border-navy-900/8 p-3">
        <label htmlFor={`support-reply-${threadId}`} className="sr-only">
          Your message
        </label>
        <textarea
          id={`support-reply-${threadId}`}
          rows={2}
          maxLength={SUPPORT_MAX_LENGTH}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={as === "staff" ? "Reply as Parcelo…" : "Write a message…"}
          className="min-h-11 flex-1 resize-none rounded-2xl bg-cool-grey px-4 py-2.5 ring-1 ring-navy-900/10 outline-none focus:ring-2 focus:ring-navy-500"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {sending ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <SendHorizontal className="size-4" />
          )}
        </button>
      </form>
    </div>
  );
}
