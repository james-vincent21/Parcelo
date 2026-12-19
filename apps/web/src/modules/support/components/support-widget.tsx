"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LifeBuoy, LoaderCircle, MessageSquarePlus, X } from "lucide-react";
import { toast } from "react-toastify";
import { SOCKET_EVENTS, SUPPORT_MAX_LENGTH, type SupportThread } from "@parcelo/shared";
import { routes } from "@/config/routes";
import { api, errorMessage } from "@/lib/api/client";
import { authClient, useSession } from "@/lib/auth-client";
import { closeSocket, useSocketEvent } from "@/lib/socket";
import { unread as unreadStore } from "@/lib/unread";
import { cn } from "@/lib/utils";
import { SupportConversation, type SupportPush } from "./support-conversation";

type View = { kind: "list" } | { kind: "new" } | { kind: "thread"; id: string; subject: string };

/**
 * The help button in the corner for signed-in customers and riders: their
 * conversations with Parcelo, and a way to start one. Staff answer from the
 * admin panel. Also signs the person out at once if staff ban them.
 */
export function SupportWidget() {
  const { data } = useSession();
  const role = data?.user.role;
  if (!data || role === "admin") return null;
  return <Widget key={data.user.id} />;
}

function Widget() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>({ kind: "list" });
  const [threads, setThreads] = useState<SupportThread[] | null>(null);

  const load = useCallback(async () => {
    try {
      setThreads(await api<SupportThread[]>("/support/threads"));
    } catch {
      setThreads((current) => current ?? []);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  useSocketEvent<SupportPush>(SOCKET_EVENTS.SUPPORT_MESSAGE, (push) => {
    void load();
    if (
      push.message.from === "staff" &&
      !(open && view.kind === "thread" && view.id === push.threadId)
    ) {
      toast.info(`Parcelo support replied: ${push.message.body.slice(0, 80)}`, {
        onClick: () => {
          setOpen(true);
          setView({ kind: "thread", id: push.threadId, subject: "Support" });
        },
      });
    }
  });

  // Staff banned this account: end the session here too.
  useSocketEvent<{ banned?: boolean }>(SOCKET_EVENTS.ACCOUNT_SYNC, async (payload) => {
    if (!payload?.banned) {
      router.refresh();
      return;
    }
    await authClient.signOut().catch(() => undefined);
    closeSocket();
    toast.error("Your account has been suspended. Contact Parcelo if you think this is a mistake.");
    router.replace(routes.login);
    router.refresh();
  });

  const unread = threads?.reduce((sum, thread) => sum + thread.unread, 0) ?? 0;
  useEffect(() => {
    unreadStore.setSupport(unread);
  }, [unread]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? "Close help" : "Help and support"}
        className="fixed right-4 bottom-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-navy-900 pr-5 pl-4 font-semibold text-white shadow-xl shadow-navy-900/30 transition-transform hover:scale-105 sm:right-6 sm:bottom-6"
      >
        {open ? <X className="size-5" /> : <LifeBuoy className="size-5" />}
        Help
        {unread > 0 && !open && (
          <span className="absolute -top-1 -right-1 inline-flex size-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold ring-2 ring-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Parcelo support"
          className="fixed right-4 bottom-22 z-40 flex h-[min(34rem,calc(100dvh-8rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-2xl ring-1 ring-navy-900/10 motion-safe:animate-pop-in sm:right-6 sm:bottom-24"
        >
          <header className="flex items-center gap-2 bg-navy-900 px-4 py-3.5 text-white">
            {view.kind !== "list" && (
              <button
                type="button"
                onClick={() => setView({ kind: "list" })}
                aria-label="Back"
                className="rounded-full p-1.5 hover:bg-white/10"
              >
                <ArrowLeft className="size-4" />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">
                {view.kind === "thread"
                  ? view.subject
                  : view.kind === "new"
                    ? "New message"
                    : "Help & support"}
              </p>
              <p className="text-xs text-white/60">We usually reply within the hour, 8am–8pm.</p>
            </div>
          </header>

          {view.kind === "list" && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                {threads === null ? (
                  <LoaderCircle
                    className="mx-auto my-10 size-6 animate-spin text-navy-900/30"
                    aria-label="Loading"
                  />
                ) : threads.length === 0 ? (
                  <div className="px-4 py-10 text-center">
                    <LifeBuoy className="mx-auto size-10 text-brand-600" aria-hidden="true" />
                    <p className="mt-3 font-semibold text-navy-900">How can we help?</p>
                    <p className="mt-1 text-sm text-navy-900/60">
                      Ask about a parcel, your account or anything else. A real person answers.
                    </p>
                  </div>
                ) : (
                  <ul className="grid gap-1.5">
                    {threads.map((thread) => (
                      <li key={thread.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setView({ kind: "thread", id: thread.id, subject: thread.subject })
                          }
                          className="grid w-full gap-0.5 rounded-2xl p-3 text-left hover:bg-cool-grey"
                        >
                          <span className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate font-semibold text-navy-900">
                              {thread.subject}
                            </span>
                            {thread.unread > 0 && (
                              <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">
                                {thread.unread}
                              </span>
                            )}
                            {thread.status === "closed" && (
                              <span className="rounded-full bg-cool-grey px-2 py-0.5 text-xs text-navy-900/60">
                                Closed
                              </span>
                            )}
                          </span>
                          <span className="truncate text-sm text-navy-900/60">
                            {thread.lastMessage}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="border-t border-navy-900/8 p-3">
                <button
                  type="button"
                  onClick={() => setView({ kind: "new" })}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-600 font-semibold text-white hover:bg-brand-700"
                >
                  <MessageSquarePlus className="size-4" /> New message
                </button>
              </div>
            </div>
          )}

          {view.kind === "new" && (
            <NewThread
              onOpened={(thread) => {
                void load();
                setView({ kind: "thread", id: thread.id, subject: thread.subject });
              }}
            />
          )}

          {view.kind === "thread" && (
            <SupportConversation
              key={view.id}
              threadId={view.id}
              as="user"
              onSent={() => void load()}
              onRead={() => void load()}
              className="min-h-0 flex-1"
            />
          )}
        </div>
      )}
    </>
  );
}

function NewThread({ onOpened }: { onOpened: (thread: SupportThread) => void }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      onOpened(
        await api<SupportThread>("/support/threads", { method: "POST", body: { subject, body } }),
      );
      toast.success("Sent. We'll reply here and you'll see it straight away.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const field =
    "w-full rounded-2xl bg-cool-grey px-4 py-3 ring-1 ring-navy-900/10 outline-none focus:ring-2 focus:ring-navy-500";

  return (
    <form onSubmit={submit} className="grid flex-1 content-start gap-3 overflow-y-auto p-4">
      <label className="grid gap-1.5 text-sm font-semibold text-navy-900">
        Subject
        <input
          required
          maxLength={120}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          placeholder="e.g. Parcel PCL-AB12CD is late"
          className={cn(field, "font-normal")}
        />
      </label>
      <label className="grid gap-1.5 text-sm font-semibold text-navy-900">
        Message
        <textarea
          required
          rows={6}
          maxLength={SUPPORT_MAX_LENGTH}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Tell us what happened. Add the tracking code if it's about a parcel."
          className={cn(field, "resize-none font-normal")}
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-600 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {busy && <LoaderCircle className="size-4 animate-spin" />} Send
      </button>
    </form>
  );
}
