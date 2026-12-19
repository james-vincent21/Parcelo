"use client";

import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  BadgeCheck,
  Bike,
  CalendarDays,
  Check,
  Clock3,
  FileText,
  LoaderCircle,
  LogOut,
  Mail,
  PackageCheck,
  Phone,
  Route as RouteIcon,
  Settings,
  ShieldAlert,
  UserRoundCheck,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  SOCKET_EVENTS,
  type ParcelStats,
  type RiderStatus,
  type RiderSummary,
} from "@parcelo/shared";
import { Avatar, HopBox, PhoneEditor } from "@/components/shared";
import { Button, ButtonLink } from "@/components/ui";
import { routes } from "@/config/routes";
import { api } from "@/lib/api/client";
import { authClient } from "@/lib/auth-client";
import { closeSocket, useSocketEvent } from "@/lib/socket";
import { cn } from "@/lib/utils";
import { formatPence } from "@/modules/parcels";
import { useLiveLocation } from "../lib/use-live-location";
import { useOfferAlert } from "../lib/use-offer-alert";
import { useRiderLive } from "../lib/use-rider-live";
import { JobAlerts } from "./job-alerts";
import { JobCard } from "./job-card";
import { OfferCard } from "./offer-card";
import { PresencePanel } from "./presence-panel";

const memberSince = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(new Date(iso));

const statusCopy: Record<
  RiderStatus,
  { label: string; detail: string; className: string; icon: ComponentType<{ className?: string }> }
> = {
  pending: {
    label: "Pending approval",
    detail: "We're checking your details. You can go online once you're approved.",
    className: "bg-amber-400/15 text-amber-200 ring-amber-300/30",
    icon: Clock3,
  },
  approved: {
    label: "Approved",
    detail: "You're cleared to ride. Go online to get jobs nearby.",
    className: "bg-emerald-400/15 text-emerald-200 ring-emerald-300/30",
    icon: BadgeCheck,
  },
  suspended: {
    label: "Suspended",
    detail: "Your account is on hold. Contact Parcelo support to sort it out.",
    className: "bg-red-400/15 text-red-200 ring-red-300/30",
    icon: ShieldAlert,
  },
};

/** The signed-in rider's dashboard. */
export function RiderDashboard({ rider }: { rider: RiderSummary }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const firstName = rider.name.split(/\s+/)[0] ?? rider.name;
  const status = statusCopy[rider.status];
  const approved = rider.status === "approved";
  const { live, setLive, refresh } = useRiderLive();
  const online = !!live && live.state !== "OFFLINE";
  const gps = useLiveLocation(online && live?.location?.mode !== "fixed");
  useOfferAlert(live?.offer);
  const [stats, setStats] = useState<ParcelStats | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setStats(await api<ParcelStats>("/parcels/stats"));
    } catch {
      // Tiles show a dash until the next try.
    }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(loadStats);
  }, [loadStats]);
  useSocketEvent(SOCKET_EVENTS.PARCEL_UPDATE, () => void loadStats());

  const signOut = async () => {
    setSigningOut(true);
    const { error } = await authClient.signOut();
    closeSocket();
    if (error) {
      setSigningOut(false);
      toast.error("Couldn't sign you out. Please try again.");
      return;
    }
    toast.success("You're signed out. Ride safe!");
    router.replace(routes.home);
    router.refresh();
  };

  const steps: { title: string; detail: string; state: "done" | "current" | "todo" }[] = [
    { title: "Create your rider account", detail: "Done. Welcome aboard!", state: "done" },
    {
      title: "Verify your email",
      detail: rider.emailVerified ? "Verified" : "Check your inbox for the code",
      state: rider.emailVerified ? "done" : "current",
    },
    {
      title: "Add your mobile number",
      detail: rider.phone
        ? "Customers can call you about their parcel"
        : "Customers call you on it. Needed to go online.",
      state: rider.phone ? "done" : "current",
    },
    {
      title: "Parcelo approval",
      detail: approved ? "Approved" : "We review new riders within 2 working days",
      state: approved ? "done" : "current",
    },
  ];

  return (
    <div className="grid gap-6 lg:gap-8">
      {/* Identity and status */}
      <section
        aria-labelledby="rider-name"
        className="relative isolate overflow-hidden rounded-[2rem] bg-navy-900 px-6 pt-8 pb-7 text-white shadow-[0_30px_80px_-30px_rgba(13,25,51,0.6)] motion-safe:animate-fade-up sm:px-10 sm:pt-10"
      >
        <div
          aria-hidden="true"
          className="absolute -top-32 -right-24 -z-10 size-96 rounded-full bg-brand-600/35 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-40 -left-20 -z-10 size-96 rounded-full bg-navy-600/50 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:36px_36px] opacity-[0.07]"
        />

        <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
            <div className="relative w-fit">
              <Avatar
                name={rider.name}
                image={rider.image}
                size={112}
                className="shadow-xl ring-4 ring-white/90 motion-safe:animate-pop-in"
              />
              <span
                title="Parcelo rider"
                className="absolute right-0.5 bottom-0.5 inline-flex size-8 items-center justify-center rounded-full bg-brand-600 ring-4 ring-navy-900"
              >
                <Bike className="size-4 text-white" aria-label="Parcelo rider" />
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold tracking-wide text-brand-300 uppercase">
                Rider · Hello, {firstName}
              </p>
              <h1
                id="rider-name"
                className="mt-1 text-3xl leading-tight font-bold tracking-tight sm:text-4xl"
              >
                {rider.name}
              </h1>
              <p className="mt-1.5 flex items-center gap-2 text-white/70">
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{rider.email}</span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1",
                    status.className,
                  )}
                >
                  <status.icon className="size-4" aria-hidden="true" />
                  {status.label}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium text-white/85 ring-1 ring-white/15">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  Riding since {memberSince(rider.memberSince)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:items-end">
            <PresencePanel
              live={live}
              approved={approved}
              hasPhone={!!rider.phone}
              gps={gps}
              onChange={setLive}
            />
            {!online && (
              <p className="max-w-xs text-sm text-white/60 lg:text-right">{status.detail}</p>
            )}
          </div>
        </div>
      </section>

      {/* Right now: an offer to answer, or the job in hand */}
      {live?.offer && (
        <OfferCard key={live.offer.id} offer={live.offer} onChange={setLive} onRefresh={refresh} />
      )}
      {live?.job && (
        <JobCard
          key={live.job.id}
          job={live.job}
          riderId={rider.id}
          riderAt={live.location}
          onChange={setLive}
          onRefresh={refresh}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon={PackageCheck}
          label="Delivered"
          value={stats ? String(stats.delivered) : "–"}
          delay={60}
        />
        <Stat
          icon={RouteIcon}
          label="All jobs"
          value={stats ? String(stats.total) : "–"}
          delay={120}
        />
        <Stat
          icon={Banknote}
          label="Cash to hand in"
          value={stats ? formatPence(stats.codOwedPence) : "–"}
          delay={180}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5 lg:gap-8">
        {/* Getting started */}
        <Card title="Get ready to ride" icon={UserRoundCheck} className="lg:col-span-2" delay={220}>
          <ol className="grid gap-1">
            {steps.map((step, i) => (
              <li key={step.title} className="relative flex gap-4 pb-5 last:pb-0">
                {i < steps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute top-9 bottom-1 left-[15px] w-0.5 rounded-full",
                      step.state === "done" ? "bg-emerald-400" : "bg-navy-900/10",
                    )}
                  />
                )}
                <span
                  className={cn(
                    "relative inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                    step.state === "done" && "bg-emerald-500 text-white",
                    step.state === "current" && "bg-brand-50 text-brand-600 ring-2 ring-brand-600",
                    step.state === "todo" && "bg-cool-grey text-navy-900/45",
                  )}
                >
                  {step.state === "done" ? (
                    <Check className="size-4" strokeWidth={3} aria-label="Done" />
                  ) : (
                    i + 1
                  )}
                </span>
                <div className="min-w-0 pt-1">
                  <p className="font-semibold text-navy-900">{step.title}</p>
                  <p className="mt-0.5 text-sm text-navy-900/55">{step.detail}</p>
                  {step.title === "Add your mobile number" && (
                    <PhoneEditor phone={rider.phone} className="mt-2" />
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Card>

        {/* What happens next */}
        <Card title="How jobs reach you" icon={FileText} className="lg:col-span-3" delay={280}>
          <div className="flex flex-col items-center px-4 py-4 text-center">
            <div className="scale-150">
              <HopBox />
            </div>
            <h3 className="mt-8 text-lg font-bold text-navy-900">
              {live?.job
                ? "You're on a job"
                : online
                  ? "Waiting for the next job"
                  : "You're offline"}
            </h3>
            <p className="mt-1.5 max-w-md text-navy-900/60">
              {!approved
                ? "Once you're approved and online, the nearest parcels are offered to you first."
                : online
                  ? "The nearest parcel is offered to you first. It pops up here and, if you're waiting at one place, we email you too."
                  : "Go online, choose where you'll wait and for how long. When the time is up you go offline by yourself."}
            </p>
            {online && !live?.job && <JobAlerts />}
            <ul className="mt-6 grid w-full max-w-md gap-2 text-left text-sm text-navy-900/70">
              <li className="flex gap-2 rounded-2xl bg-cool-grey p-3">
                <Phone className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
                Call the sender and receiver from the job card. The customer can chat with you too.
              </li>
              <li className="flex gap-2 rounded-2xl bg-cool-grey p-3">
                <Bike className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
                Ask the receiver for their 4-digit delivery code to finish a job.
              </li>
            </ul>
          </div>
        </Card>
      </div>

      {/* Account */}
      <div
        className="flex flex-col gap-3 rounded-[1.75rem] bg-white p-5 ring-1 ring-navy-900/8 motion-safe:animate-fade-up sm:flex-row sm:items-center sm:justify-between sm:p-6"
        style={{ animationDelay: "340ms" }}
      >
        <p className="text-navy-900/65">
          Update your details, password and sign-in methods in your account.
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={routes.profile} variant="outline">
            <Settings aria-hidden="true" />
            Account settings
          </ButtonLink>
          <Button variant="ghost" onClick={signOut} disabled={signingOut}>
            {signingOut ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <LogOut aria-hidden="true" />
            )}
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  delay,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  delay: number;
}) {
  return (
    <div
      className="flex items-center gap-4 rounded-[1.5rem] bg-white p-5 shadow-[0_24px_60px_-34px_rgba(13,25,51,0.3)] ring-1 ring-navy-900/8 motion-safe:animate-fade-up"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-sm font-medium text-navy-900/55">{label}</p>
        <p className="text-2xl font-bold tracking-tight text-navy-900">{value}</p>
      </div>
    </div>
  );
}

function Card({
  title,
  icon: Icon,
  className,
  delay = 0,
  children,
}: {
  title: string;
  icon: ComponentType<{ className?: string }>;
  className?: string;
  delay?: number;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-[1.75rem] bg-white p-6 shadow-[0_24px_60px_-34px_rgba(13,25,51,0.3)] ring-1 ring-navy-900/8 motion-safe:animate-fade-up sm:p-8",
        className,
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <h2 className="mb-6 flex items-center gap-2.5 text-lg font-bold text-navy-900">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
