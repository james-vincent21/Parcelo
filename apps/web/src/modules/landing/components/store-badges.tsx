import { AppleLogo, GooglePlayLogo } from "@/components/shared";
import { cn } from "@/lib/utils";
import { appStores, type AppStore } from "../data/apps-content";

/**
 * A store badge in the familiar black style. Not a link: the apps aren't
 * published yet, so it says "coming soon" instead of "download".
 */
function StoreBadge({ store }: { store: AppStore }) {
  return (
    <li className="group relative inline-flex h-12 items-center gap-2.5 overflow-hidden rounded-xl bg-black pr-4 pl-3 text-white shadow-[0_10px_24px_-12px_rgba(13,25,51,0.6)] ring-1 ring-white/10 sm:h-14 sm:gap-3 sm:pr-5 sm:pl-4">
      {store.id === "app-store" ? (
        <AppleLogo className="size-6 -translate-y-px sm:size-7" />
      ) : (
        <GooglePlayLogo className="size-5.5 sm:size-6.5" />
      )}
      <span className="leading-none">
        <span className="block text-[10px] text-white/75 sm:text-[11px]">{store.kicker}</span>
        <span className="mt-1 block text-base font-semibold tracking-tight sm:text-[19px]">
          {store.name}
        </span>
      </span>
      {/* A light sweep every few seconds, so the badges don't read as buttons that do nothing. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-linear-to-r from-transparent via-white/25 to-transparent opacity-0 motion-safe:animate-[badge-shine_5s_ease-in-out_infinite] motion-safe:opacity-100"
      />
    </li>
  );
}

export function StoreBadges({ className }: { className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-3", className)}>
      {appStores.map((store) => (
        <StoreBadge key={store.id} store={store} />
      ))}
    </ul>
  );
}
