"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, Pencil, Phone } from "lucide-react";
import { toast } from "react-toastify";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const UK_PHONE = /^\+?[0-9][0-9 ()-]{6,19}$/;

/**
 * Shows the account's phone number and lets the person change it. Riders
 * need one: customers see it and call them about their parcel.
 */
export function PhoneEditor({
  phone,
  tone = "light",
  className,
}: {
  phone: string | null;
  tone?: "light" | "dark";
  className?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(!phone);
  const [value, setValue] = useState(phone ?? "");
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const next = value.trim();
    if (!UK_PHONE.test(next)) {
      toast.error("Enter a valid phone number, e.g. 07700 900123.");
      return;
    }
    setBusy(true);
    const { error } = await authClient.updateUser({ phone: next });
    setBusy(false);
    if (error) {
      toast.error(error.message ?? "Couldn't save your number.");
      return;
    }
    toast.success("Phone number saved.");
    setEditing(false);
    router.refresh();
  };

  const dark = tone === "dark";
  if (!editing) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <Phone
          className={cn("size-4", dark ? "text-white/60" : "text-navy-900/50")}
          aria-hidden="true"
        />
        <span className={cn("font-semibold", dark ? "text-white" : "text-navy-900")}>{phone}</span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold",
            dark ? "text-white/70 hover:bg-white/10" : "text-navy-700 hover:bg-navy-50",
          )}
        >
          <Pencil className="size-3" aria-hidden="true" /> Change
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className={cn("flex flex-wrap items-center gap-2", className)}>
      <label htmlFor="phone-editor" className="sr-only">
        Mobile number
      </label>
      <input
        id="phone-editor"
        type="tel"
        autoComplete="tel"
        placeholder="07700 900123"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="h-10 w-44 rounded-full bg-white px-4 text-[15px] text-navy-900 ring-1 ring-navy-900/15 outline-none focus:ring-2 focus:ring-navy-500"
      />
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}{" "}
        Save
      </button>
    </form>
  );
}
