"use client";

import { useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { SOCKET_EVENTS, type SupportThread } from "@parcelo/shared";
import { useSocketEvent } from "@/lib/socket";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/modules/parcels";
import { SupportConversation } from "@/modules/support";
import { adminAction, useAdminData } from "../lib/use-admin-data";
import { Chips, Empty, Loading, Panel, SmallButton } from "./ui";

type Filter = "open" | "closed";

/** The support inbox: every customer and rider conversation, and the reply box. */
export function SupportTab() {
  const [filter, setFilter] = useState<Filter>("open");
  const { data, reload } = useAdminData<SupportThread[]>(`/admin/support?status=${filter}`);
  const [selected, setSelected] = useState<string | null>(null);
  useSocketEvent(SOCKET_EVENTS.SUPPORT_MESSAGE, () => void reload());

  const thread = data?.find((t) => t.id === selected) ?? null;

  const setStatus = async (t: SupportThread, status: Filter) => {
    if (
      await adminAction(
        `/admin/support/${t.id}/status`,
        { status },
        status === "closed" ? "Conversation closed." : "Conversation reopened.",
      )
    ) {
      setSelected(null);
      void reload();
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[22rem_1fr]">
      <Panel
        title="Inbox"
        actions={
          <Chips
            value={filter}
            onChange={(value) => {
              setFilter(value);
              setSelected(null);
            }}
            options={[
              { id: "open", label: "Open" },
              { id: "closed", label: "Closed" },
            ]}
          />
        }
      >
        {!data ? (
          <Loading />
        ) : data.length === 0 ? (
          <Empty>{filter === "open" ? "Inbox zero. Nice." : "No closed conversations."}</Empty>
        ) : (
          <ul className="grid max-h-[36rem] grid-cols-1 gap-1.5 overflow-y-auto">
            {data.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setSelected(t.id)}
                  className={cn(
                    "grid w-full grid-cols-1 gap-0.5 rounded-2xl p-3 text-left transition-colors",
                    selected === t.id ? "bg-navy-900 text-white" : "hover:bg-cool-grey",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{t.subject}</span>
                    {t.unread > 0 && (
                      <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">
                        {t.unread}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      "truncate text-xs",
                      selected === t.id ? "text-white/70" : "text-navy-900/55",
                    )}
                  >
                    {t.userName} · {t.userRole} · {formatDateTime(t.lastMessageAt)}
                  </span>
                  <span
                    className={cn(
                      "truncate text-sm",
                      selected === t.id ? "text-white/80" : "text-navy-900/65",
                    )}
                  >
                    {t.lastMessage}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <section className="flex min-h-[28rem] flex-col overflow-hidden rounded-[1.75rem] bg-white ring-1 ring-navy-900/8">
        {thread ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-900/8 p-4">
              <div className="min-w-0">
                <p className="truncate font-bold text-navy-900">{thread.subject}</p>
                <p className="truncate text-sm text-navy-900/55">
                  {thread.userName} · {thread.userEmail} · {thread.userRole}
                </p>
              </div>
              {thread.status === "open" ? (
                <SmallButton tone="plain" onClick={() => void setStatus(thread, "closed")}>
                  <CheckCircle2 className="mr-1 inline size-3.5" aria-hidden="true" /> Mark solved
                </SmallButton>
              ) : (
                <SmallButton tone="plain" onClick={() => void setStatus(thread, "open")}>
                  <RotateCcw className="mr-1 inline size-3.5" aria-hidden="true" /> Reopen
                </SmallButton>
              )}
            </header>
            <SupportConversation
              key={thread.id}
              threadId={thread.id}
              as="staff"
              onSent={() => void reload()}
              className="h-[30rem] flex-1"
            />
          </>
        ) : (
          <div className="m-auto p-8 text-center text-navy-900/55">
            Choose a conversation to read and reply.
          </div>
        )}
      </section>
    </div>
  );
}
