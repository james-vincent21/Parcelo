"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import {
  BookOpen,
  Check,
  Copy,
  FlaskConical,
  KeyRound,
  LoaderCircle,
  Plus,
  Radio,
  TriangleAlert,
} from "lucide-react";
import type { AdminApiKey, ApiMode, CreatedApiKey } from "@parcelo/shared";
import { env } from "@/config/env";
import { routes } from "@/config/routes";
import { api, errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/modules/parcels";
import { adminAction, useAdminData } from "../lib/use-admin-data";
import { Empty, Loading, Panel, SmallButton } from "./ui";

/** Where partners call: this site's own origin, which forwards /api to the API. */
const partnerBase = `${env.siteUrl}/api/partner/v1`;

const MODES: { id: ApiMode; label: string; hint: string; icon: typeof Radio }[] = [
  {
    id: "TEST",
    label: "Test (sandbox)",
    hint: "Fake parcels: no rider is ever sent. For building and testing.",
    icon: FlaskConical,
  },
  {
    id: "LIVE",
    label: "Live",
    hint: "Real deliveries: riders are sent to every booking.",
    icon: Radio,
  },
];

/**
 * Partner API access, as a Client ID + Client Secret pair. Nobody has it by
 * default: staff give a customer account credentials here (e.g. "Foodli"),
 * usually test ones first and live ones when the partner is ready. The
 * secret is shown once; revoking credentials stops them at once.
 */
export function ApiKeysTab() {
  const { data, reload } = useAdminData<AdminApiKey[]>("/admin/api-keys", { live: false });
  const [created, setCreated] = useState<CreatedApiKey | null>(null);

  const editWebhook = async (key: AdminApiKey) => {
    const url = prompt(
      `Webhook URL for ${key.name} (${modeLabel(key.mode)}), https://…\nLeave empty to stop sending updates.`,
      key.webhookUrl ?? "",
    );
    if (url === null) return;
    const ok = await adminAction(
      `/admin/api-keys/${key.id}/webhook`,
      { webhookUrl: url.trim() || null },
      url.trim() ? "Webhook URL saved." : "Webhooks turned off.",
      "PUT",
    );
    if (ok) void reload();
  };

  const revoke = async (key: AdminApiKey) => {
    if (
      !confirm(
        `Revoke ${key.name}'s ${modeLabel(key.mode)} credentials (${key.clientId})? They stop working at once.`,
      )
    )
      return;
    if (
      await adminAction(`/admin/api-keys/${key.id}/revoke`, {}, `${key.name}'s access is revoked.`)
    )
      void reload();
  };

  return (
    <div className="grid grid-cols-1 gap-6">
      <NewKeyForm
        onCreated={(key) => {
          setCreated(key);
          void reload();
        }}
      />
      {created && <CreatedKey created={created} onDone={() => setCreated(null)} />}

      <Panel title="API credentials">
        {!data ? (
          <Loading />
        ) : data.length === 0 ? (
          <Empty>No one has API access yet.</Empty>
        ) : (
          <ul className="grid grid-cols-1 gap-2">
            {data.map((key) => (
              <li
                key={key.id}
                className={cn(
                  "grid grid-cols-1 gap-3 rounded-2xl p-4 ring-1 ring-navy-900/8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center",
                  key.revokedAt && "bg-cool-grey/60 opacity-70",
                )}
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-navy-900">
                    {key.name}
                    <ModeBadge mode={key.mode} />
                    {key.revokedAt ? (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                        Revoked
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        Active
                      </span>
                    )}
                  </p>
                  <p className="mt-1 truncate text-sm text-navy-900/60">
                    {key.owner ? `${key.owner.name} · ${key.owner.email}` : "Account deleted"}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="text-navy-900/50">Client ID</span>
                    <code className="rounded-md bg-cool-grey px-1.5 py-0.5 text-xs break-all text-navy-900">
                      {key.clientId}
                    </code>
                    <CopyButton value={key.clientId} label="Copy Client ID" small />
                    <span className="text-navy-900/50">
                      Secret <code className="text-xs">pcs_…{key.secretLast4}</code>
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs break-all text-navy-900/50">
                    {key.parcels} parcel{key.parcels === 1 ? "" : "s"} · made{" "}
                    {formatDateTime(key.createdAt)} ·{" "}
                    {key.lastUsedAt ? `last used ${formatDateTime(key.lastUsedAt)}` : "never used"}
                    {" · "}
                    {key.webhookUrl ? `webhook ${key.webhookUrl}` : "no webhook"}
                  </p>
                </div>
                {!key.revokedAt && (
                  <div className="flex flex-wrap gap-2">
                    <SmallButton tone="plain" onClick={() => void editWebhook(key)}>
                      Webhook
                    </SmallButton>
                    <SmallButton tone="bad" onClick={() => void revoke(key)}>
                      Revoke
                    </SmallButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

const modeLabel = (mode: ApiMode) => (mode === "LIVE" ? "live" : "test");

function ModeBadge({ mode }: { mode: ApiMode }) {
  return mode === "LIVE" ? (
    <span className="rounded-full bg-navy-900 px-2 py-0.5 text-xs font-semibold text-white">
      Live
    </span>
  ) : (
    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
      Test
    </span>
  );
}

const field =
  "h-11 w-full rounded-xl bg-cool-grey px-3.5 text-[15px] ring-1 ring-navy-900/10 outline-none focus:ring-2 focus:ring-navy-500";

function NewKeyForm({ onCreated }: { onCreated: (key: CreatedApiKey) => void }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<ApiMode>("TEST");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const key = await api<CreatedApiKey>("/admin/api-keys", {
        method: "POST",
        body: { email, name, mode, webhookUrl: webhookUrl.trim() || null },
      });
      toast.success(`${key.name} now has ${modeLabel(key.mode)} API access.`);
      setEmail("");
      setName("");
      setWebhookUrl("");
      onCreated(key);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title="Give API access"
      actions={
        <Link
          href={routes.developers}
          target="_blank"
          className="inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-navy-900 ring-1 ring-navy-900/15 hover:bg-cool-grey"
        >
          <BookOpen className="size-4" aria-hidden="true" /> Developer docs
        </Link>
      }
    >
      <p className="mb-4 flex items-start gap-3 text-navy-900/70">
        <KeyRound className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
        <span>
          Only accounts you give credentials can use the Parcelo API. The business signs up as a{" "}
          <strong>customer</strong> first. Give them <strong>test</strong> credentials to build
          with, then <strong>live</strong> ones when they&apos;re ready. Base URL:{" "}
          <code className="break-all">{partnerBase}</code>
        </span>
      </p>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4">
        <fieldset className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <legend className="mb-1.5 text-sm font-semibold text-navy-900">Environment</legend>
          {MODES.map(({ id, label, hint, icon: Icon }) => (
            <label
              key={id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 ring-1 transition-colors",
                mode === id
                  ? "bg-navy-50 ring-2 ring-navy-900"
                  : "ring-navy-900/12 hover:ring-navy-900/30",
              )}
            >
              <input
                type="radio"
                name="mode"
                value={id}
                checked={mode === id}
                onChange={() => setMode(id)}
                className="sr-only"
              />
              <Icon className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
              <span>
                <span className="block font-semibold text-navy-900">{label}</span>
                <span className="block text-sm text-navy-900/60">{hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_1.4fr_auto] md:items-end">
          <label className="grid grid-cols-1 gap-1.5 text-sm font-semibold text-navy-900">
            Account email
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ops@foodli.com"
              className={field}
            />
          </label>
          <label className="grid grid-cols-1 gap-1.5 text-sm font-semibold text-navy-900">
            Name
            <input
              required
              maxLength={60}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Foodli"
              className={field}
            />
          </label>
          <label className="grid grid-cols-1 gap-1.5 text-sm font-semibold text-navy-900">
            <span>
              Webhook URL <span className="font-normal text-navy-900/50">(optional)</span>
            </span>
            <input
              type="url"
              value={webhookUrl}
              onChange={(event) => setWebhookUrl(event.target.value)}
              placeholder="https://foodli.com/webhooks/parcelo"
              className={field}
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
              <Plus className="size-4" aria-hidden="true" />
            )}
            Create credentials
          </button>
        </div>
      </form>
    </Panel>
  );
}

/** The new Client ID and secrets. The secrets are shown this once, never again. */
function CreatedKey({ created, onDone }: { created: CreatedApiKey; onDone: () => void }) {
  return (
    <Panel className="ring-2 ring-amber-300">
      <p className="mb-4 flex items-start gap-3 font-semibold text-navy-900">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-500" aria-hidden="true" />
        <span>
          {created.name}&apos;s {modeLabel(created.mode)} credentials. Copy the secrets now and send
          them securely: they won&apos;t be shown again. The Client ID stays visible below.
        </span>
      </p>
      <div className="grid grid-cols-1 gap-3">
        <Secret label="Client ID" value={created.clientId} />
        <Secret label="Client Secret" value={created.clientSecret} />
        <Secret label="Webhook signing secret" value={created.webhookSecret} />
      </div>
      <div className="mt-4 flex justify-end">
        <SmallButton tone="plain" onClick={onDone}>
          I&apos;ve copied them
        </SmallButton>
      </div>
    </Panel>
  );
}

function Secret({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-navy-900">{label}</p>
      <div className="flex items-center gap-2 rounded-xl bg-night p-2 pl-3.5">
        <code className="min-w-0 flex-1 text-sm break-all text-white select-all">{value}</code>
        <CopyButton value={value} label={`Copy ${label}`} />
      </div>
    </div>
  );
}

function CopyButton({ value, label, small }: { value: string; label: string; small?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it.");
    }
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg",
        small
          ? "size-7 text-navy-900/60 hover:bg-cool-grey"
          : "size-9 bg-white/10 text-white hover:bg-white/20",
      )}
    >
      {copied ? (
        <Check className="size-4" aria-hidden="true" />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
