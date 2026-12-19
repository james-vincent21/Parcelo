"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CalendarDays,
  KeyRound,
  LoaderCircle,
  LogOut,
  Mail,
  MonitorSmartphone,
  ShieldCheck,
  User,
  UserRound,
} from "lucide-react";
import { toast } from "react-toastify";
import type { Profile } from "@parcelo/shared";
import { GoogleLogo, PhoneEditor } from "@/components/shared";
import { Button, ButtonLink } from "@/components/ui";
import { routes } from "@/config/routes";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { ParcelSummary } from "@/modules/parcels";
import { Avatar } from "@/components/shared";

const memberSince = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(new Date(iso));

const roleLabel: Record<string, string> = {
  customer: "Customer account",
  rider: "Rider account",
  admin: "Admin",
};

const riderStatusLabel: Record<string, string> = {
  pending: "Pending approval",
  approved: "Approved",
  suspended: "Suspended",
};

/** The signed-in person's account page. */
export function ProfileView({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"signout" | "google" | "sessions" | null>(null);
  const hasGoogle = profile.signInMethods.includes("google");
  const hasPassword = profile.signInMethods.includes("password");
  const firstName = profile.name.split(/\s+/)[0] ?? profile.name;
  const isRider = profile.role === "rider";
  const resetHref = `${routes.forgotPassword}?email=${encodeURIComponent(profile.email)}` as Route;

  const signOut = async () => {
    setBusy("signout");
    const { error } = await authClient.signOut();
    if (error) {
      setBusy(null);
      toast.error("Couldn't sign you out. Please try again.");
      return;
    }
    toast.success("You're signed out. See you soon!");
    router.replace(routes.home);
    router.refresh();
  };

  const connectGoogle = async () => {
    setBusy("google");
    const { error } = await authClient.linkSocial({
      provider: "google",
      callbackURL: window.location.origin + routes.profile,
    });
    if (error) {
      setBusy(null);
      toast.error(
        error.code === "PROVIDER_NOT_FOUND"
          ? "Google sign-in isn't switched on yet."
          : (error.message ?? "Couldn't connect Google. Please try again."),
      );
    }
  };

  const signOutOthers = async () => {
    setBusy("sessions");
    const { error } = await authClient.revokeOtherSessions();
    setBusy(null);
    if (error) toast.error("Couldn't sign out your other devices. Please try again.");
    else toast.success("Signed out everywhere else.");
  };

  return (
    <div className="grid gap-6 lg:gap-8">
      {/* Identity */}
      <section
        aria-labelledby="profile-name"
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
                name={profile.name}
                image={profile.image}
                size={112}
                className="shadow-xl ring-4 ring-white/90 motion-safe:animate-pop-in"
              />
              {profile.emailVerified && (
                <span
                  title="Email verified"
                  className="absolute right-0.5 bottom-0.5 inline-flex size-8 items-center justify-center rounded-full bg-emerald-500 ring-4 ring-navy-900"
                >
                  <BadgeCheck className="size-4.5 text-white" aria-label="Email verified" />
                </span>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold tracking-wide text-brand-300 uppercase">
                Hello, {firstName}
              </p>
              <h1
                id="profile-name"
                className="mt-1 text-3xl leading-tight font-bold tracking-tight sm:text-4xl"
              >
                {profile.name}
              </h1>
              <p className="mt-1.5 flex items-center gap-2 text-white/70">
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{profile.email}</span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Chip icon={UserRound}>{roleLabel[profile.role] ?? profile.role}</Chip>
                <Chip icon={CalendarDays}>Member since {memberSince(profile.memberSince)}</Chip>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {isRider ? (
              <ButtonLink href={routes.rider} size="lg">
                Rider dashboard
              </ButtonLink>
            ) : (
              <ButtonLink href={routes.shipTrack} size="lg">
                Send a parcel
              </ButtonLink>
            )}
            <Button variant="outlineLight" size="lg" onClick={signOut} disabled={busy !== null}>
              {busy === "signout" ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <LogOut aria-hidden="true" />
              )}
              Sign out
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-5 lg:gap-8">
        {/* Personal details */}
        <Card title="Personal details" icon={User} className="lg:col-span-3" delay={80}>
          <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            <Detail label="Full name" value={profile.name} />
            <Detail
              label="Email"
              value={profile.email}
              badge={profile.emailVerified ? "Verified" : "Not verified"}
              good={profile.emailVerified}
            />
            <div className="min-w-0">
              <dt className="text-sm font-medium text-navy-900/50">
                Mobile number
                {isRider && <span className="text-navy-900/40"> · customers call you on it</span>}
              </dt>
              <dd className="mt-1">
                <PhoneEditor phone={profile.phone} />
              </dd>
            </div>
            <Detail
              label="Account type"
              value={roleLabel[profile.role] ?? profile.role}
              badge={profile.riderStatus ? riderStatusLabel[profile.riderStatus] : undefined}
              good={profile.riderStatus === "approved"}
            />
          </dl>
        </Card>

        {/* Sign-in & security */}
        <Card title="Sign-in & security" icon={ShieldCheck} className="lg:col-span-2" delay={160}>
          <ul className="divide-y divide-navy-900/8">
            <SecurityRow
              icon={<GoogleLogo className="size-5" />}
              title="Google"
              detail={hasGoogle ? "Connected" : "Sign in with one tap"}
              good={hasGoogle}
              action={
                hasGoogle ? null : (
                  <RowButton onClick={connectGoogle} busy={busy === "google"}>
                    Connect
                  </RowButton>
                )
              }
            />
            <SecurityRow
              icon={<KeyRound className="size-5 text-navy-700" />}
              title="Password"
              detail={hasPassword ? "Set" : "Not set: you sign in with Google"}
              good={hasPassword}
              action={
                <ButtonLink href={resetHref} variant="ghost" size="sm">
                  {hasPassword ? "Change" : "Set one"}
                </ButtonLink>
              }
            />
            <SecurityRow
              icon={<MonitorSmartphone className="size-5 text-navy-700" />}
              title="Other devices"
              detail="Signed in on a shared or lost device?"
              action={
                <RowButton onClick={signOutOthers} busy={busy === "sessions"}>
                  Sign out
                </RowButton>
              }
            />
          </ul>
        </Card>
      </div>

      {/* Parcels: what a customer sent, or a rider's jobs */}
      {profile.role !== "admin" && (
        <Card title={isRider ? "Your jobs" : "Your parcels"} delay={240}>
          <ParcelSummary role={isRider ? "rider" : "customer"} />
        </Card>
      )}
    </div>
  );
}

function Chip({
  icon: Icon,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium text-white/85 ring-1 ring-white/15 backdrop-blur">
      <Icon className="size-4" aria-hidden="true" />
      {children}
    </span>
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
  icon?: ComponentType<{ className?: string }>;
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
        {Icon && (
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
        )}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Detail({
  label,
  value,
  badge,
  good,
  icon: Icon,
}: {
  label: string;
  value: string | null;
  badge?: string;
  good?: boolean;
  icon?: ComponentType<{ className?: string }>;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm font-medium text-navy-900/50">{label}</dt>
      <dd className="mt-1 flex flex-wrap items-center gap-2 font-semibold text-navy-900">
        {Icon && value && <Icon className="size-4 text-navy-900/40" aria-hidden="true" />}
        <span className={cn("truncate", !value && "font-normal text-navy-900/40")}>
          {value ?? "Not added"}
        </span>
        {badge && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-semibold",
              good ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700",
            )}
          >
            {badge}
          </span>
        )}
      </dd>
    </div>
  );
}

function SecurityRow({
  icon,
  title,
  detail,
  good,
  action,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  good?: boolean;
  action: ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cool-grey ring-1 ring-navy-900/5">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-navy-900">{title}</p>
        <p
          className={cn(
            "flex items-center gap-1.5 text-sm",
            good ? "text-emerald-600" : "text-navy-900/55",
          )}
        >
          {good && <BadgeCheck className="size-3.5" aria-hidden="true" />}
          {detail}
        </p>
      </div>
      {action}
    </li>
  );
}

function RowButton({
  onClick,
  busy,
  children,
}: {
  onClick: () => void;
  busy: boolean;
  children: ReactNode;
}) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} disabled={busy}>
      {busy && <LoaderCircle className="animate-spin" aria-hidden="true" />}
      {children}
    </Button>
  );
}
