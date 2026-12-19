import Image from "next/image";
import { CircleCheck, MessageCircle, PackageCheck } from "lucide-react";
import { LogoMark } from "@/components/layout";
import { cn } from "@/lib/utils";
import { authShowcase } from "../data/auth-content";

const icons = [PackageCheck, MessageCircle, CircleCheck];

/**
 * Positions in the photo's own pixels (565 wide), turned into cqw of the
 * panel, so the overlay stays locked to the photo at any panel width.
 */
const u = (px: number) => `${+((px * 100) / showcasePhoto.width).toFixed(3)}cqw`;

/** The photo carries the frosted cards; their text and icons are drawn on top. */
const showcasePhoto = {
  src: "/auth/courier-doorstep-rider.jpg",
  width: 565,
  height: 460,
  /** Top-left corner of each frosted card in the photo. */
  cards: [
    { left: 42, top: 157 },
    { left: 70, top: 239 },
    { left: 98, top: 321 },
  ],
  card: { width: 285, height: 63.5 },
};

/**
 * The navy panel beside the form on large screens: a doorstep delivery photo
 * fading into navy, a stack of delivery updates on frosted cards, then the
 * pitch.
 */
export function AuthShowcase({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "@container relative isolate flex-col overflow-hidden rounded-[1.75rem] bg-[radial-gradient(120%_70%_at_0%_80%,#18336a_0%,#112650_40%,var(--color-night)_80%)] text-white motion-safe:animate-fade-up",
        className,
      )}
    >
      <div
        className="relative w-full mask-[linear-gradient(to_bottom,black_82%,transparent)]"
        style={{ aspectRatio: `${showcasePhoto.width} / ${showcasePhoto.height}` }}
      >
        <Image
          src={showcasePhoto.src}
          alt="A Parcelo rider handing a parcel to a customer at her front door"
          fill
          priority
          sizes="(min-width: 1280px) 620px, 50vw"
          className="object-cover"
        />

        <div className="absolute" style={{ left: u(45), top: u(40), width: u(38), height: u(38) }}>
          <LogoMark className="size-full motion-safe:animate-float" />
        </div>

        <ul aria-label="Example delivery updates">
          {authShowcase.updates.map((update, i) => {
            const Icon = icons[i] ?? CircleCheck;
            const card = showcasePhoto.cards[i];
            if (!card) return null;
            return (
              <li
                key={update.title}
                className="absolute flex items-center"
                style={{
                  left: u(card.left),
                  top: u(card.top),
                  width: u(showcasePhoto.card.width),
                  height: u(showcasePhoto.card.height),
                  paddingLeft: u(14.5),
                  gap: u(13),
                }}
              >
                <span
                  className="relative inline-flex shrink-0 items-center justify-center bg-brand-600 shadow-[0_6px_16px_-6px_rgba(227,24,55,0.8)] motion-safe:animate-[reveal-pop_0.8s_cubic-bezier(0.34,1.56,0.64,1)_both]"
                  style={{
                    width: u(36),
                    height: u(36),
                    borderRadius: u(8),
                    animationDelay: `${450 + i * 280}ms`,
                  }}
                >
                  {i === 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-[inherit] bg-brand-600 motion-safe:animate-ping"
                    />
                  )}
                  <Icon
                    className="relative"
                    style={{ width: u(18), height: u(18) }}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </span>
                <span
                  className="leading-tight motion-safe:animate-[soft-in_0.7s_var(--ease-out-quart)_both]"
                  style={{ animationDelay: `${550 + i * 280}ms` }}
                >
                  <span className="block font-semibold" style={{ fontSize: u(13.5) }}>
                    {update.title}
                  </span>
                  <span
                    className="block text-white/65"
                    style={{ fontSize: u(11.5), marginTop: u(3) }}
                  >
                    {update.detail}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="relative mt-auto" style={{ padding: `${u(12)} ${u(44)} ${u(48)}` }}>
        <p
          className="leading-[1.1] font-bold tracking-tight motion-safe:animate-fade-up"
          style={{ fontSize: `max(2rem, ${u(35)})`, animationDelay: "250ms" }}
        >
          {authShowcase.title}
        </p>
        <p
          className="max-w-[26rem] leading-relaxed text-white/65 motion-safe:animate-fade-up"
          style={{
            fontSize: `max(0.95rem, ${u(15.5)})`,
            marginTop: u(16),
            animationDelay: "350ms",
          }}
        >
          {authShowcase.description}
        </p>
      </div>
    </div>
  );
}
