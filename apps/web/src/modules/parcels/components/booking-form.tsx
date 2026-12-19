"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Banknote,
  FileText,
  Gift,
  LoaderCircle,
  MapPin,
  Package,
  PackageOpen,
  PoundSterling,
  Wine,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  PARCEL_LIMITS,
  PARCEL_TYPE_LABEL,
  PARCEL_TYPES,
  type Parcel,
  type ParcelQuote,
  type ParcelType,
  type PricingSettings,
} from "@parcelo/shared";
import { Button } from "@/components/ui";
import { api, errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { formatKm, formatPence } from "../lib/format";

const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

const TYPE_ICON: Record<ParcelType, typeof Package> = {
  DOCUMENT: FileText,
  SMALL: Package,
  MEDIUM: PackageOpen,
  FRAGILE: Wine,
};

type Stop = { name: string; phone: string; address: string; postcode: string };

const inputClass =
  "h-12 w-full rounded-xl bg-white px-4 text-[15px] text-navy-900 ring-1 ring-navy-900/12 outline-none transition-shadow placeholder:text-navy-900/35 focus:ring-2 focus:ring-navy-500";

/** Book a same-day delivery. Delivery is free for now; cash on delivery is optional. */
export function BookingForm({
  defaults,
  onBooked,
}: {
  defaults: { name: string; phone: string | null };
  onBooked: (parcel: Parcel) => void;
}) {
  const [pickup, setPickup] = useState<Stop>({
    name: defaults.name,
    phone: defaults.phone ?? "",
    address: "",
    postcode: "",
  });
  const [drop, setDrop] = useState<Stop>({ name: "", phone: "", address: "", postcode: "" });
  const [parcelType, setParcelType] = useState<ParcelType>("SMALL");
  const [weightKg, setWeightKg] = useState("1");
  const [cod, setCod] = useState(false);
  const [codPounds, setCodPounds] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [pricing, setPricing] = useState<PricingSettings | null>(null);
  const [quote, setQuote] = useState<ParcelQuote | null>(null);
  const free = pricing?.free ?? true;

  useEffect(() => {
    api<PricingSettings>("/pricing").then(setPricing, () => undefined);
  }, []);

  // The price for these places and this parcel type. A UK postcode is priced as
  // soon as it looks complete; any other area (e.g. "Gulshan 1, Dhaka") only once
  // the rider leaves the box, so half-typed words are never looked up.
  const [settled, setSettled] = useState({ pickup: "", drop: "" });
  const ready = (text: string, tone: "pickup" | "drop") =>
    UK_POSTCODE.test(text) || (text.length >= 2 && settled[tone] === text);
  const from = pickup.postcode.trim();
  const to = drop.postcode.trim();
  const quotable = !free && ready(from, "pickup") && ready(to, "drop");
  const settle = (tone: "pickup" | "drop") => (text: string) =>
    setSettled((was) => ({ ...was, [tone]: text }));
  useEffect(() => {
    if (!quotable) return;
    const timer = setTimeout(() => {
      api<ParcelQuote>("/parcels/quote", {
        method: "POST",
        body: { pickupPostcode: from, dropPostcode: to, parcelType },
      }).then(setQuote, () => setQuote(null));
    }, 450);
    return () => clearTimeout(timer);
  }, [quotable, from, to, parcelType]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const weightGrams = Math.round(Number(weightKg) * 1000);
    if (
      !Number.isFinite(weightGrams) ||
      weightGrams <= 0 ||
      weightGrams > PARCEL_LIMITS.maxWeightGrams
    ) {
      toast.error("Weight must be between 0.1 and 25 kg.");
      return;
    }
    const codPence = cod ? Math.round(Number(codPounds) * 100) : 0;
    if (
      cod &&
      (!Number.isFinite(codPence) || codPence <= 0 || codPence > PARCEL_LIMITS.maxCodPence)
    ) {
      toast.error("Cash on delivery must be between £0.01 and £500.");
      return;
    }
    setBusy(true);
    try {
      const parcel = await api<Parcel>("/parcels", {
        method: "POST",
        body: { pickup, drop, parcelType, weightGrams, codPence, note: note.trim() || undefined },
      });
      setDrop({ name: "", phone: "", address: "", postcode: "" });
      setNote("");
      setCod(false);
      setCodPounds("");
      onBooked(parcel);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-6">
      <div className="grid gap-5 md:grid-cols-2">
        <StopFields
          title="Collect from"
          tone="pickup"
          value={pickup}
          onChange={setPickup}
          onSettle={settle("pickup")}
        />
        <StopFields
          title="Deliver to"
          tone="drop"
          value={drop}
          onChange={setDrop}
          onSettle={settle("drop")}
        />
      </div>

      <fieldset>
        <legend className="mb-2.5 text-sm font-semibold text-navy-900">
          What are you sending?
        </legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {PARCEL_TYPES.map((type) => {
            const Icon = TYPE_ICON[type];
            const active = parcelType === type;
            return (
              <label
                key={type}
                className={cn(
                  "flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-3 py-3.5 text-sm font-semibold ring-1 transition-all has-focus-visible:ring-2 has-focus-visible:ring-navy-500",
                  active
                    ? "bg-navy-900 text-white ring-navy-900"
                    : "bg-white text-navy-900 ring-navy-900/12 hover:ring-navy-900/30",
                )}
              >
                <input
                  type="radio"
                  name="parcelType"
                  value={type}
                  checked={active}
                  onChange={() => setParcelType(type)}
                  className="sr-only"
                />
                <Icon className="size-5" aria-hidden="true" />
                {PARCEL_TYPE_LABEL[type]}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Weight (kg)" htmlFor="weight">
          <input
            id="weight"
            type="number"
            inputMode="decimal"
            min="0.1"
            max="25"
            step="0.1"
            required
            value={weightKg}
            onChange={(event) => setWeightKg(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Note for the rider (optional)" htmlFor="note">
          <input
            id="note"
            maxLength={500}
            placeholder="e.g. Ring the bell twice"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={inputClass}
          />
        </Field>
      </div>

      <div className="rounded-2xl bg-cool-grey p-4 ring-1 ring-navy-900/8">
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={cod}
            onChange={(event) => setCod(event.target.checked)}
            className="size-5 accent-brand-600"
          />
          <Banknote className="size-5 text-navy-700" aria-hidden="true" />
          <span className="text-[15px] font-semibold text-navy-900">Collect cash on delivery</span>
        </label>
        {cod && (
          <div className="mt-3 flex items-center gap-2 pl-8">
            <span className="text-lg font-semibold text-navy-900">£</span>
            <label htmlFor="cod" className="sr-only">
              Amount to collect
            </label>
            <input
              id="cod"
              type="number"
              inputMode="decimal"
              min="0.01"
              max="500"
              step="0.01"
              required
              placeholder="0.00"
              value={codPounds}
              onChange={(event) => setCodPounds(event.target.value)}
              className={cn(inputClass, "max-w-40")}
            />
            <span className="text-sm text-navy-900/55">
              The rider collects this from the receiver.
            </span>
          </div>
        )}
      </div>

      <div
        className={cn(
          "flex flex-col gap-4 rounded-2xl p-4 ring-1 sm:flex-row sm:items-center sm:justify-between",
          free ? "bg-emerald-50 ring-emerald-200" : "bg-navy-50 ring-navy-900/10",
        )}
      >
        {free ? (
          <p className="flex items-center gap-2.5 font-semibold text-emerald-900">
            <Gift className="size-5" aria-hidden="true" />
            Delivery is free while we launch
          </p>
        ) : (
          <p className="flex items-center gap-2.5 font-semibold text-navy-900" aria-live="polite">
            <PoundSterling className="size-5" aria-hidden="true" />
            {quotable && quote ? (
              <span>
                Delivery {formatPence(quote.deliveryChargePence, { freeLabel: "Free" })}
                <span className="ml-2 text-sm font-normal text-navy-900/60">
                  {formatKm(quote.distanceKm)} by road
                </span>
              </span>
            ) : pricing ? (
              <span>
                From {formatPence(pricing.basePence[parcelType])}
                <span className="ml-2 text-sm font-normal text-navy-900/60">
                  Enter both postcodes or areas for the exact price
                </span>
              </span>
            ) : (
              "Working out the price…"
            )}
          </p>
        )}
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <MapPin aria-hidden="true" />
          )}
          Book delivery
        </Button>
      </div>
    </form>
  );
}

function StopFields({
  title,
  tone,
  value,
  onChange,
  onSettle,
}: {
  title: string;
  tone: "pickup" | "drop";
  value: Stop;
  onChange: (stop: Stop) => void;
  /** Called when the postcode box loses focus, with its trimmed text. */
  onSettle: (postcode: string) => void;
}) {
  const id = (field: string) => `${tone}-${field}`;
  const set = (field: keyof Stop) => (event: { target: { value: string } }) =>
    onChange({ ...value, [field]: event.target.value });
  return (
    <fieldset className="grid gap-3 rounded-2xl bg-cool-grey/60 p-4 ring-1 ring-navy-900/8">
      <legend className="sr-only">{title}</legend>
      <p className="flex items-center gap-2 text-sm font-bold text-navy-900">
        <span
          aria-hidden="true"
          className={cn(
            "size-2.5 rounded-full",
            tone === "pickup" ? "bg-navy-900" : "bg-brand-600",
          )}
        />
        {title}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={tone === "pickup" ? "Sender's name" : "Receiver's name"} htmlFor={id("name")}>
          <input
            id={id("name")}
            required
            minLength={2}
            maxLength={80}
            autoComplete={tone === "pickup" ? "name" : "off"}
            value={value.name}
            onChange={set("name")}
            className={inputClass}
          />
        </Field>
        <Field label="Phone" htmlFor={id("phone")}>
          <input
            id={id("phone")}
            type="tel"
            required
            placeholder="07700 900123"
            autoComplete={tone === "pickup" ? "tel" : "off"}
            value={value.phone}
            onChange={set("phone")}
            className={inputClass}
          />
        </Field>
      </div>
      <Field label="Address" htmlFor={id("address")}>
        <input
          id={id("address")}
          required
          minLength={5}
          maxLength={200}
          placeholder="House number, street, town"
          value={value.address}
          onChange={set("address")}
          className={inputClass}
        />
      </Field>
      <Field label="Postcode or area" htmlFor={id("postcode")}>
        <input
          id={id("postcode")}
          required
          minLength={2}
          maxLength={80}
          placeholder="SW1A 1AA or Gulshan 1, Dhaka"
          value={value.postcode}
          onChange={set("postcode")}
          onBlur={() => onSettle(value.postcode.trim())}
          className={cn(inputClass, "sm:max-w-sm")}
        />
      </Field>
    </fieldset>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-semibold text-navy-900/70">
        {label}
      </label>
      {children}
    </div>
  );
}
