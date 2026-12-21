"use client";

import { useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { LoaderCircle, MailPlus, ShieldCheck, UserMinus, X } from "lucide-react";
import type { AddAdminResult, AdminTeam } from "@parcelo/shared";
import { api, errorMessage } from "@/lib/api/client";
import { formatDateTime } from "@/modules/parcels";
import { useAdminData } from "../lib/use-admin-data";
import { Empty, Loading, Panel, SmallButton } from "./ui";

/**
 * Parcelo staff. Any admin adds another by email: an existing account
 * becomes an admin at once, and an email with no account gets an invitation
 * (it becomes an admin account when they sign up and verify). Both are
 * emailed. Admins set in the server's ADMIN_EMAILS can't be removed here.
 */
export function TeamTab() {
  const { data, reload } = useAdminData<AdminTeam>("/admin/team");

  const remove = async (id: string, name: string) => {
    if (!confirm(`Remove ${name}'s admin access? They become a customer and are signed out.`)) {
      return;
    }
    try {
      await api(`/admin/team/${id}`, { method: "DELETE" });
      toast.success(`${name} is no longer an admin.`);
      void reload();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const cancel = async (email: string) => {
    if (!confirm(`Cancel the invitation for ${email}?`)) return;
    try {
      await api(`/admin/team/invites/${encodeURIComponent(email)}`, { method: "DELETE" });
      toast.success("Invitation cancelled.");
      void reload();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6">
      <AddAdminForm onAdded={() => void reload()} />

      <Panel title="Admins">
        {!data ? (
          <Loading />
        ) : (
          <ul className="grid grid-cols-1 gap-2">
            {data.admins.map((admin) => (
              <li
                key={admin.id}
                className="grid grid-cols-1 gap-3 rounded-2xl p-4 ring-1 ring-navy-900/8 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-navy-900">
                    {admin.name}
                    {admin.you && (
                      <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy-900">
                        You
                      </span>
                    )}
                    {admin.fromConfig && (
                      <span
                        title="Set in the server's ADMIN_EMAILS"
                        className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800"
                      >
                        Server config
                      </span>
                    )}
                  </p>
                  <p className="truncate text-sm text-navy-900/60">{admin.email}</p>
                  <p className="text-xs text-navy-900/45">
                    {admin.lastLoginAt
                      ? `Last sign-in ${formatDateTime(admin.lastLoginAt)}`
                      : "No sign-in yet"}
                  </p>
                </div>
                {!admin.you && !admin.fromConfig && (
                  <SmallButton tone="bad" onClick={() => void remove(admin.id, admin.name)}>
                    <UserMinus className="size-4" aria-hidden="true" /> Remove
                  </SmallButton>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Invitations">
        {!data ? (
          <Loading />
        ) : data.invites.length === 0 ? (
          <Empty>No open invitations.</Empty>
        ) : (
          <ul className="grid grid-cols-1 gap-2">
            {data.invites.map((invite) => (
              <li
                key={invite.email}
                className="grid grid-cols-1 gap-3 rounded-2xl p-4 ring-1 ring-navy-900/8 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-navy-900">{invite.email}</p>
                  <p className="text-xs text-navy-900/45">
                    Invited {invite.invitedBy ? `by ${invite.invitedBy} ` : ""}
                    {formatDateTime(invite.createdAt)} · expires {formatDateTime(invite.expiresAt)}
                  </p>
                </div>
                <SmallButton tone="plain" onClick={() => void cancel(invite.email)}>
                  <X className="size-4" aria-hidden="true" /> Cancel
                </SmallButton>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function AddAdminForm({ onAdded }: { onAdded: () => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const address = email.trim();
    if (!confirm(`Give ${address} full admin access to Parcelo?`)) return;
    setBusy(true);
    try {
      const added = await api<AddAdminResult>("/admin/team", {
        method: "POST",
        body: { email: address },
      });
      toast.success(
        added.result === "promoted"
          ? `${added.email} is now an admin. We've emailed them.`
          : `No account with ${added.email} yet: we've emailed them an invitation.`,
      );
      setEmail("");
      onAdded();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Add an admin">
      <p className="mb-4 flex items-start gap-3 text-navy-900/70">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
        <span>
          Admins see and change everything: parcels, riders, users, pricing and API access. If the
          email already has a Parcelo account, it becomes an admin now and the person is signed out
          to log in again. If not, they get an invitation to sign up with that email.
        </span>
      </p>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="grid flex-1 grid-cols-1 gap-1.5 text-sm font-semibold text-navy-900">
          Email
          <input
            type="email"
            required
            maxLength={200}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@parcelo.uk"
            className="h-11 rounded-xl bg-cool-grey px-3.5 text-[15px] font-normal text-navy-900 outline-none placeholder:text-navy-900/40 focus:ring-2 focus:ring-navy-500"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-navy-900 px-6 font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
        >
          {busy ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <MailPlus className="size-4" aria-hidden="true" />
          )}
          Add admin
        </button>
      </form>
    </Panel>
  );
}
