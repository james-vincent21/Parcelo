"use client";

import { useState, type FormEvent } from "react";
import { BadgeCheck, Ban, Search } from "lucide-react";
import type { AdminUser } from "@parcelo/shared";
import { Avatar } from "@/components/shared";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/modules/parcels";
import { adminAction, useAdminData } from "../lib/use-admin-data";
import { Chips, Empty, Loading, Panel, SmallButton } from "./ui";

type Role = "all" | "customer" | "rider" | "admin";

/** Everyone with an account: search, see their last sign-in, ban or unban. */
export function UsersTab({ meId }: { meId: string }) {
  const [role, setRole] = useState<Role>("all");
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const path = `/admin/users?${new URLSearchParams({ ...(role !== "all" ? { role } : {}), ...(q ? { q } : {}) })}`;
  const { data, reload } = useAdminData<AdminUser[]>(path);

  const search = (event: FormEvent) => {
    event.preventDefault();
    setQ(query.trim());
  };

  const ban = async (user: AdminUser) => {
    const reason = prompt(
      `Ban ${user.name}? They are signed out everywhere and can't sign in.\n\nReason (they see it):`,
    );
    if (reason === null) return;
    if (
      await adminAction(
        `/admin/users/${user.id}/ban`,
        { reason: reason || undefined },
        `${user.name} is banned.`,
      )
    )
      void reload();
  };
  const unban = async (user: AdminUser) => {
    if (await adminAction(`/admin/users/${user.id}/unban`, {}, `${user.name} can sign in again.`))
      void reload();
  };

  return (
    <Panel
      title="Users"
      actions={
        <form onSubmit={search} className="relative">
          <span className="sr-only">Search users</span>
          <Search
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-navy-900/40"
            aria-hidden="true"
          />
          <input
            aria-label="Search by name or email"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name or email"
            className="h-9 w-56 rounded-full bg-cool-grey pr-3 pl-9 text-sm ring-1 ring-navy-900/10 outline-none focus:ring-2 focus:ring-navy-500"
          />
        </form>
      }
    >
      <div className="mb-4">
        <Chips
          value={role}
          onChange={setRole}
          options={[
            { id: "all", label: "Everyone" },
            { id: "customer", label: "Customers" },
            { id: "rider", label: "Riders" },
            { id: "admin", label: "Staff" },
          ]}
        />
      </div>
      {!data ? (
        <Loading />
      ) : data.length === 0 ? (
        <Empty>No one matches.</Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-2">
          {data.map((user) => (
            <li
              key={user.id}
              className={cn(
                "flex flex-wrap items-center gap-3 rounded-2xl p-3 ring-1",
                user.banned ? "bg-red-50/60 ring-red-200" : "ring-navy-900/8",
              )}
            >
              <Avatar name={user.name} image={user.image} size={40} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate font-semibold text-navy-900">
                  {user.name}
                  {user.emailVerified && (
                    <BadgeCheck className="size-4 text-emerald-600" aria-label="Email verified" />
                  )}
                </p>
                <p className="truncate text-sm text-navy-900/55">
                  {user.email}
                  {user.phone && ` · ${user.phone}`}
                </p>
              </div>
              <div className="text-right text-xs text-navy-900/55">
                <p>
                  <span className="rounded-full bg-cool-grey px-2 py-0.5 font-semibold text-navy-900 capitalize">
                    {user.role}
                  </span>
                  {user.riderStatus && (
                    <span className="ml-1 capitalize">· {user.riderStatus}</span>
                  )}
                </p>
                <p className="mt-1">
                  Last sign-in: {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "never"}
                </p>
                <p>Joined {formatDateTime(user.memberSince)}</p>
              </div>
              <div className="w-24 text-right">
                {user.id === meId || user.role === "admin" ? null : user.banned ? (
                  <SmallButton tone="good" onClick={() => void unban(user)}>
                    Unban
                  </SmallButton>
                ) : (
                  <SmallButton tone="bad" onClick={() => void ban(user)}>
                    <Ban className="mr-1 inline size-3.5" aria-hidden="true" />
                    Ban
                  </SmallButton>
                )}
              </div>
              {user.banned && user.banReason && (
                <p className="w-full text-sm text-red-800">Banned: {user.banReason}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
