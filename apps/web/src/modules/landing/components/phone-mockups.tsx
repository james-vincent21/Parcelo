import type { CSSProperties } from "react";
import {
  BellRing,
  ChevronLeft,
  House,
  MessageCircle,
  Package,
  Phone,
  Send,
  Truck,
  User,
  Wifi,
} from "lucide-react";
import { logoMark } from "@/components/layout";
import { cn } from "@/lib/utils";
import { appPreview } from "../data/apps-content";
import {
  appAnim,
  appKf,
  appLoopCss,
  CHAT_SECONDS,
  TRACK_SECONDS,
  TYPING_BEFORE,
} from "../lib/app-loop";

/*
 * Two phones drawn in SVG, in the style of an iPhone 16 (Dynamic Island,
 * action button, Camera Control) and a Pixel 10 Pro (centred punch-hole,
 * flat frame, buttons on the right). Stylised, not product renders. Their
 * screens are a preview of the Parcelo app and loop while in view: see
 * ../lib/app-loop.ts. Under reduced motion they show one still moment.
 */

const TRACK = { x: 45, y: 252, width: 210 };
/** The still shown without animation: 60% of the way. */
const STILL_PROGRESS = 0.6;

/** The Parcelo mark at (x, y), `height` tall. */
function Mark({ x, y, height }: { x: number; y: number; height: number }) {
  return (
    <image
      href={logoMark.src}
      x={x}
      y={y}
      height={height}
      width={(height * logoMark.width) / logoMark.height}
    />
  );
}

function Battery({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width="22"
        height="11"
        rx="3"
        fill="none"
        strokeWidth="1"
        className="stroke-navy-900/40"
      />
      <rect x={x + 2} y={y + 2} width="15" height="7" rx="1.5" className="fill-navy-900" />
      <rect x={x + 23} y={y + 3.5} width="1.5" height="4" rx="0.75" className="fill-navy-900/40" />
    </g>
  );
}

/** One looping element: the static style plus its animation. */
const anim = (name: string, seconds: number, still?: CSSProperties, delay?: number) => ({
  className: "track-anim",
  style: { ...still, ...appAnim(name, seconds, { delay }) },
});

/** iPhone 16 style: live tracking for one parcel. */
export function IphoneMockup({ className }: { className?: string }) {
  const { code, eta, timeline, rider, banner } = appPreview;
  const rowY = (i: number) => 330 + i * 34;
  const lastDone = timeline.findLastIndex((step) => step.state !== "pending");

  return (
    <svg
      viewBox="0 0 300 620"
      aria-hidden="true"
      className={cn("block h-auto w-full font-sans select-none", className)}
    >
      <defs>
        <linearGradient id="iphone-frame" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#56638a" />
          <stop offset="0.45" stopColor="#222b42" />
          <stop offset="1" stopColor="#46527a" />
        </linearGradient>
        <clipPath id="iphone-screen">
          <rect x="13" y="10" width="274" height="600" rx="42" />
        </clipPath>
        <filter id="iphone-banner-shadow" x="-20%" y="-40%" width="140%" height="200%">
          <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#0d1933" floodOpacity="0.2" />
        </filter>
      </defs>

      {/* Action button and volume on the left; side button and Camera Control on the right. */}
      <g fill="#2a3349">
        <rect x="0" y="112" width="6" height="28" rx="2" />
        <rect x="0" y="160" width="6" height="48" rx="2" />
        <rect x="0" y="218" width="6" height="48" rx="2" />
        <rect x="294" y="178" width="6" height="76" rx="2" />
        <rect x="295" y="336" width="5" height="44" rx="2" />
      </g>
      <rect x="3" y="0" width="294" height="620" rx="54" fill="url(#iphone-frame)" />
      <rect x="7" y="4" width="286" height="612" rx="50" fill="#05070d" />

      <g clipPath="url(#iphone-screen)">
        <rect x="13" y="10" width="274" height="600" className="fill-cool-grey" />

        {/* Status bar */}
        <text x="44" y="37" fontSize="13" fontWeight="600" className="fill-navy-900">
          9:41
        </text>
        <g className="fill-navy-900">
          {[4, 6, 8, 10].map((h, i) => (
            <rect key={h} x={204 + i * 4} y={37 - h} width="2.6" height={h} rx="0.8" />
          ))}
        </g>
        <Wifi x={222} y={25} size={14} strokeWidth={2.6} className="text-navy-900" />
        <Battery x={242} y={27} />

        {/* App header */}
        <Mark x={31} y={60} height={26} />
        <text x="65" y="79" fontSize="17" fontWeight="700" className="fill-navy-900">
          Parcelo
        </text>
        <circle cx="253" cy="72" r="15" className="fill-white stroke-navy-100" />
        <BellRing x={245} y={64} size={16} strokeWidth={2} className="text-navy-900" />
        <circle
          cx="261"
          cy="64"
          r="4"
          className="fill-brand-600 stroke-cool-grey"
          strokeWidth="2"
        />

        <text x="31" y="116" fontSize="10.5" className="fill-navy-900/55">
          Tracking number
        </text>
        <text x="31" y="136" fontSize="17" fontWeight="700" className="fill-navy-900">
          {code}
        </text>

        {/* Status card, with the rider moving along the route */}
        <rect x="31" y="150" width="238" height="124" rx="20" className="fill-navy-900" />
        <circle cx="262" cy="150" r="62" className="fill-white/5" />
        <rect x="45" y="164" width="80" height="22" rx="11" className="fill-brand-600" />
        <circle cx="57" cy="175" r="3" className="fill-white" />
        <text x="65" y="179" fontSize="10.5" fontWeight="700" className="fill-white">
          In transit
        </text>
        <text x="45" y="210" fontSize="11" className="fill-white/70">
          Arriving today
        </text>
        <text x="45" y="233" fontSize="19" fontWeight="700" className="fill-white">
          {eta}
        </text>
        <rect
          x={TRACK.x}
          y={TRACK.y}
          width={TRACK.width}
          height="6"
          rx="3"
          className="fill-white/15"
        />
        <rect
          x={TRACK.x}
          y={TRACK.y}
          width={TRACK.width}
          height="6"
          rx="3"
          {...anim(appKf.progress, TRACK_SECONDS, {
            transformBox: "fill-box",
            transformOrigin: "left",
            transform: `scaleX(${STILL_PROGRESS})`,
          })}
          className="track-anim fill-brand-600"
        />
        <g
          {...anim(appKf.rider, TRACK_SECONDS, {
            transform: `translateX(${TRACK.width * STILL_PROGRESS}px)`,
          })}
        >
          <circle cx={TRACK.x} cy={TRACK.y + 3} r="8" className="fill-white" />
          <circle cx={TRACK.x} cy={TRACK.y + 3} r="3.5" className="fill-brand-600" />
        </g>

        {/* Timeline */}
        <text x="31" y="304" fontSize="12.5" fontWeight="700" className="fill-navy-900">
          Delivery progress
        </text>
        <text x="269" y="304" fontSize="9.5" textAnchor="end" className="fill-navy-900/50">
          Updated just now
        </text>
        <line
          x1="43"
          y1={rowY(0)}
          x2="43"
          y2={rowY(timeline.length - 1)}
          strokeWidth="2"
          className="stroke-navy-100"
        />
        <line
          x1="43"
          y1={rowY(0)}
          x2="43"
          y2={rowY(lastDone)}
          strokeWidth="2"
          className="stroke-brand-600"
        />
        {timeline.map((step, i) => {
          const y = rowY(i);
          return (
            <g key={step.label}>
              {step.state === "done" && (
                <>
                  <circle cx="43" cy={y} r="8" className="fill-brand-600" />
                  <path
                    d={`M39.6 ${y}l2.3 2.3 4.3-4.5`}
                    fill="none"
                    stroke="#fff"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}
              {step.state === "current" && (
                <>
                  <circle
                    cx="43"
                    cy={y}
                    r="8"
                    className="origin-center fill-brand-600/30 [transform-box:fill-box] motion-safe:animate-ping"
                  />
                  <circle
                    cx="43"
                    cy={y}
                    r="8"
                    strokeWidth="2.5"
                    className="fill-white stroke-brand-600"
                  />
                  <circle cx="43" cy={y} r="3.5" className="fill-brand-600" />
                </>
              )}
              {step.state === "pending" && (
                <circle
                  cx="43"
                  cy={y}
                  r="7"
                  strokeWidth="2"
                  className="fill-white stroke-navy-200"
                />
              )}
              <text
                x="62"
                y={y + 4}
                fontSize="12"
                fontWeight={step.state === "current" ? 700 : 600}
                className={cn(
                  step.state === "current" && "fill-brand-600",
                  step.state === "done" && "fill-navy-900",
                  step.state === "pending" && "fill-navy-900/40",
                )}
              >
                {step.label}
              </text>
              <text x="269" y={y + 4} fontSize="10.5" textAnchor="end" className="fill-navy-900/50">
                {step.time}
              </text>
            </g>
          );
        })}

        {/* Rider */}
        <rect
          x="31"
          y="456"
          width="238"
          height="62"
          rx="18"
          className="fill-white stroke-navy-100"
        />
        <circle cx="59" cy="487" r="17" className="fill-brand-600" />
        <text
          x="59"
          y="492"
          fontSize="14"
          fontWeight="700"
          textAnchor="middle"
          className="fill-white"
        >
          {rider.initials}
        </text>
        <text x="85" y="483" fontSize="13" fontWeight="700" className="fill-navy-900">
          {rider.name}
        </text>
        <text x="85" y="499" fontSize="10" className="fill-navy-900/55">
          {rider.role}
        </text>
        <circle cx="216" cy="487" r="16" className="fill-cool-grey" />
        <Phone x={208} y={479} size={16} strokeWidth={2} className="text-navy-900" />
        <circle cx="251" cy="487" r="16" className="fill-navy-900" />
        <MessageCircle x={243} y={479} size={16} strokeWidth={2} className="text-white" />

        {/* Tab bar */}
        <rect x="13" y="538" width="274" height="72" className="fill-white" />
        <line x1="13" y1="538" x2="287" y2="538" className="stroke-navy-100" />
        {(
          [
            [House, "Home"],
            [Package, "Parcels"],
            [MessageCircle, "Chat"],
            [User, "Account"],
          ] as const
        ).map(([Icon, label], i) => {
          const cx = 13 + (274 * (2 * i + 1)) / 8;
          return (
            <g key={label} className={i === 0 ? "text-brand-600" : "text-navy-900/45"}>
              <Icon x={cx - 10} y={548} size={20} strokeWidth={2} />
              <text
                x={cx}
                y="582"
                fontSize="8.5"
                fontWeight="600"
                textAnchor="middle"
                fill="currentColor"
              >
                {label}
              </text>
            </g>
          );
        })}
        <circle cx="194" cy="551" r="4" className="fill-brand-600 stroke-white" strokeWidth="1.5" />
        <rect x="100" y="597" width="100" height="4" rx="2" className="fill-navy-900" />

        {/* Notification banner, sliding down from the top */}
        <g
          {...anim(appKf.banner, TRACK_SECONDS, { opacity: 0 })}
          filter="url(#iphone-banner-shadow)"
        >
          <rect x="21" y="52" width="258" height="62" rx="20" className="fill-white" />
          <rect
            x="31"
            y="63"
            width="40"
            height="40"
            rx="10"
            strokeWidth="1"
            className="fill-white stroke-navy-100"
          />
          <Mark x={37.5} y={72} height={22} />
          <text x="81" y="79" fontSize="11.5" fontWeight="700" className="fill-navy-900">
            {banner.title}
          </text>
          <text x="267" y="79" fontSize="9.5" textAnchor="end" className="fill-navy-900/50">
            now
          </text>
          <text x="81" y="96" fontSize="10.5" className="fill-navy-900/70">
            {banner.body}
          </text>
        </g>
      </g>

      {/* Dynamic Island */}
      <rect x="113" y="21" width="74" height="22" rx="11" fill="#05070d" />
    </svg>
  );
}

/** Pixel 10 Pro style: a chat with the rider, one message at a time. */
export function PixelMockup({ className }: { className?: string }) {
  const { code, eta, rider, chat } = appPreview;
  const messageY = (i: number) => 158 + i * 46;
  const typingY = messageY(TYPING_BEFORE);
  const cardY = messageY(chat.length);

  return (
    <svg
      viewBox="0 0 300 620"
      aria-hidden="true"
      className={cn("block h-auto w-full font-sans select-none", className)}
    >
      <defs>
        <linearGradient id="pixel-frame" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c4cdd9" />
          <stop offset="0.5" stopColor="#8b97aa" />
          <stop offset="1" stopColor="#c9d1dc" />
        </linearGradient>
        <clipPath id="pixel-screen">
          <rect x="12" y="12" width="272" height="596" rx="36" />
        </clipPath>
      </defs>

      {/* Power and volume, both on the right. */}
      <g fill="#8792a5">
        <rect x="290" y="150" width="8" height="46" rx="2" />
        <rect x="290" y="214" width="8" height="84" rx="2" />
      </g>
      <rect x="0" y="0" width="296" height="620" rx="46" fill="url(#pixel-frame)" />
      <rect x="4" y="4" width="288" height="612" rx="42" fill="#05070d" />

      <g clipPath="url(#pixel-screen)">
        <rect x="12" y="12" width="272" height="596" className="fill-cool-grey" />

        {/* Status bar and chat header */}
        <rect x="12" y="12" width="272" height="96" className="fill-white" />
        <text x="30" y="36" fontSize="12" fontWeight="600" className="fill-navy-900">
          9:41
        </text>
        <Wifi x={218} y={25} size={13} strokeWidth={2.6} className="text-navy-900" />
        <path d="M236 37 248 25v12Z" className="fill-navy-900" />
        <rect x="254" y="27" width="17" height="9" rx="2.5" className="fill-navy-900" />

        <ChevronLeft x={18} y={66} size={22} strokeWidth={2.2} className="text-navy-900" />
        <circle cx="62" cy="77" r="18" className="fill-brand-600" />
        <text
          x="62"
          y="82"
          fontSize="14"
          fontWeight="700"
          textAnchor="middle"
          className="fill-white"
        >
          {rider.initials}
        </text>
        <circle cx="75" cy="90" r="5" fill="#1fa463" stroke="#fff" strokeWidth="2.5" />
        <text x="89" y="74" fontSize="14" fontWeight="700" className="fill-navy-900">
          {rider.name}
        </text>
        <text x="89" y="91" fontSize="10" className="fill-navy-900/55">
          Online · Parcelo rider
        </text>
        <circle cx="260" cy="77" r="16" className="fill-cool-grey" />
        <Phone x={252} y={69} size={16} strokeWidth={2} className="text-navy-900" />
        <line x1="12" y1="108" x2="284" y2="108" className="stroke-navy-100" />

        {/* Which parcel this chat is about */}
        <rect
          x="62"
          y="120"
          width="172"
          height="24"
          rx="12"
          className="fill-white stroke-navy-100"
        />
        <Package x={75} y={126} size={12} strokeWidth={2.2} className="text-brand-600" />
        <text x="93" y="136" fontSize="9.5" fontWeight="600" className="fill-navy-900">
          {code} · In transit
        </text>

        {/* Messages */}
        {chat.map((message, i) => {
          const y = messageY(i);
          const mine = message.from === "me";
          const x = mine ? 272 - message.width : 24;
          return (
            <g key={message.text} {...anim(appKf.message(i), CHAT_SECONDS)}>
              <rect
                x={x}
                y={y}
                width={message.width}
                height="36"
                rx="18"
                className={mine ? "fill-navy-900" : "fill-white"}
              />
              {/* A squarer corner on the sender's side. */}
              <rect
                x={mine ? x + message.width - 16 : x}
                y={y + 20}
                width="16"
                height="16"
                rx="4"
                className={mine ? "fill-navy-900" : "fill-white"}
              />
              <text
                x={x + 15}
                y={y + 22.5}
                fontSize="12.5"
                fontWeight="500"
                className={mine ? "fill-white" : "fill-navy-900"}
              >
                {message.text}
              </text>
            </g>
          );
        })}

        {/* The rider typing, in the place of the message it becomes */}
        <g {...anim(appKf.typing, CHAT_SECONDS, { opacity: 0 })}>
          <rect x="24" y={typingY} width="62" height="36" rx="18" className="fill-white" />
          <rect x="24" y={typingY + 20} width="16" height="16" rx="4" className="fill-white" />
          {[0, 1, 2].map((dot) => (
            <circle
              key={dot}
              cx={42 + dot * 13}
              cy={typingY + 18}
              r="3.5"
              {...anim(appKf.dot, 1, undefined, dot * 0.15)}
              className="track-anim fill-navy-300"
            />
          ))}
        </g>

        {/* An automatic status update in the chat */}
        <g {...anim(appKf.message(chat.length), CHAT_SECONDS)}>
          <rect
            x="24"
            y={cardY}
            width="212"
            height="70"
            rx="16"
            className="fill-white stroke-navy-100"
          />
          <circle cx="51" cy={cardY + 35} r="16" className="fill-brand-50" />
          <Truck x={42} y={cardY + 26} size={18} strokeWidth={2} className="text-brand-600" />
          <text x="76" y={cardY + 31} fontSize="12" fontWeight="700" className="fill-navy-900">
            Out for delivery
          </text>
          <text x="76" y={cardY + 48} fontSize="10.5" className="fill-navy-900/60">
            Arriving {eta}
          </text>
        </g>

        {/* Message box */}
        <rect x="12" y="524" width="272" height="84" className="fill-white" />
        <line x1="12" y1="524" x2="284" y2="524" className="stroke-navy-100" />
        <rect x="24" y="538" width="200" height="40" rx="20" className="fill-cool-grey" />
        <text x="42" y="562" fontSize="11.5" className="fill-navy-900/45">
          Message {rider.name}…
        </text>
        <circle cx="252" cy="558" r="20" className="fill-brand-600" />
        <Send x={242} y={548} size={19} strokeWidth={2} className="text-white" />
        <rect x="111" y="594" width="74" height="4" rx="2" className="fill-navy-900/70" />
      </g>

      {/* Front camera */}
      <circle cx="148" cy="31" r="8.5" fill="#05070d" />
      <circle cx="148" cy="31" r="3" fill="#1c2540" />
    </svg>
  );
}

/** The shared keyframes for both phones (React dedupes the style by href). */
export function AppLoopStyle() {
  return (
    <style href="parcelo-app-loop" precedence="default">
      {appLoopCss(appPreview.chat.length + 1, TRACK.width)}
    </style>
  );
}
