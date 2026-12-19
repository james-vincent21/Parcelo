"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  LoaderCircle,
  LogOut,
  UserRound,
} from "lucide-react";
import { Avatar, CountBadge } from "@/components/shared";
import { Button, ButtonLink } from "@/components/ui";
import { routes } from "@/config/routes";
import { useSession } from "@/lib/auth-client";
import { roleHome } from "@/lib/roles";
import { useUnread } from "@/lib/unread";
import { useSignOut } from "@/lib/use-sign-out";
import { cn } from "@/lib/utils";

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

const homeLabel = (role: string | null | undefined) =>
  role === "rider" ? "Rider dashboard" : role === "admin" ? "Admin panel" : "My account";

/**
 * Header, desktop: "Login / Create an account" for visitors, the person's
 * photo and name once signed in, linking to their home: the rider dashboard
 * for riders, the account page for everyone else. Visitors see the
 * buttons while the session loads, since most visitors aren't signed in.
 */
export function HeaderAccount() {
  const { data } = useSession();

  if (!data) {
    return (
      <>
        <ButtonLink href={routes.login} variant="outline">
          Login
        </ButtonLink>
        <ButtonLink href={routes.register}>
          Create an account
          <ArrowRight aria-hidden="true" />
        </ButtonLink>
      </>
    );
  }

  return <AccountMenu user={data.user} />;
}

/** The signed-in person's photo and name; opens a menu with their home, account and Sign out. */
function AccountMenu({
  user,
}: {
  user: { name: string; email: string; image?: string | null; role?: string | null };
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const { signOut, busy } = useSignOut(() => setOpen(false));
  const news = useUnread();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[15px] font-medium text-navy-900 hover:bg-cool-grey";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        className="group flex items-center gap-3 rounded-full bg-white/80 py-1 pr-3 pl-1 shadow-sm ring-1 ring-navy-900/10 transition-[box-shadow,background-color] hover:bg-white hover:shadow-md"
      >
        <span className="relative">
          <Avatar name={user.name} image={user.image ?? null} size={38} />
          <CountBadge
            count={news.total}
            label="new"
            className="absolute -top-1.5 -right-1.5 ring-2 ring-white"
          />
        </span>
        <span className="flex flex-col text-left leading-tight">
          <span className="text-[15px] font-semibold text-navy-900">{firstName(user.name)}</span>
          <span className="text-xs text-navy-900/55">{homeLabel(user.role)}</span>
        </span>
        <ChevronDown
          className={cn("size-4 text-navy-900/40 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute top-full right-0 z-50 mt-2 w-64 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-navy-900/10 motion-safe:animate-fade-up"
        >
          <div className="border-b border-navy-900/8 px-3 pt-1.5 pb-3">
            <p className="truncate font-semibold text-navy-900">{user.name}</p>
            <p className="truncate text-sm text-navy-900/55">{user.email}</p>
          </div>
          <div className="grid gap-0.5 pt-2">
            <Link
              role="menuitem"
              href={roleHome(user.role)}
              onClick={() => setOpen(false)}
              className={item}
            >
              <ChevronRight className="size-4 text-navy-900/50" aria-hidden="true" />
              <span className="flex-1">{homeLabel(user.role)}</span>
              <CountBadge count={news.chatTotal + news.offer} label="new" />
            </Link>
            {user.role !== "customer" && (
              <Link
                role="menuitem"
                href={routes.profile}
                onClick={() => setOpen(false)}
                className={item}
              >
                <UserRound className="size-4 text-navy-900/50" aria-hidden="true" />
                Account settings
              </Link>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={signOut}
              disabled={busy}
              className={cn(item, "text-red-700 hover:bg-red-50 disabled:opacity-60")}
            >
              {busy ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="size-4" aria-hidden="true" />
              )}
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Mobile menu: the same choice, as full-width buttons. */
export function MobileAccountActions({ onNavigate }: { onNavigate: () => void }) {
  const { data } = useSession();
  const { signOut, busy } = useSignOut(onNavigate);
  const news = useUnread();

  if (!data) {
    return (
      <>
        <ButtonLink href={routes.register} size="lg" onClick={onNavigate}>
          Create an account
        </ButtonLink>
        <ButtonLink href={routes.login} variant="outline" size="lg" onClick={onNavigate}>
          Login
        </ButtonLink>
      </>
    );
  }

  const { user } = data;
  return (
    <>
      <Link
        href={roleHome(user.role)}
        onClick={onNavigate}
        className="flex items-center gap-3 rounded-2xl bg-white/70 p-3 ring-1 ring-navy-900/10"
      >
        <Avatar name={user.name} image={user.image} size={44} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-navy-900">{user.name}</span>
          <span className="block truncate text-sm text-navy-900/55">{user.email}</span>
        </span>
        <CountBadge count={news.chatTotal + news.offer} label="new" />
        <ChevronRight className="size-5 text-navy-900/40" aria-hidden="true" />
      </Link>
      <Button variant="outline" size="lg" onClick={signOut} disabled={busy}>
        {busy ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <LogOut aria-hidden="true" />
        )}
        Sign out
      </Button>
    </>
  );
}
