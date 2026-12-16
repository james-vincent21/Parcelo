import type { CSSProperties } from "react";

/**
 * Keyframes for the phone mockups in the "Mobile apps" section. Each phone
 * plays its own loop: the iPhone's delivery progress and notification banner,
 * the Pixel's chat (one message at a time, with a typing indicator).
 *
 * Elements use the global .track-anim class (globals.css): it plays the
 * animation in --track-anim, pauses it until the <Reveal> around it is in
 * view, and drops it under reduced motion, leaving the static styles.
 */
export const TRACK_SECONDS = 8;
export const CHAT_SECONDS = 12;
/** When the chat clears to start again, in percent of its loop. */
const CHAT_END = 94;

const pct = (n: number) => `${+n.toFixed(2)}%`;

/** Hidden, then shown from `from` to `to` (percent), entering from `enter`. */
function windowFrames(name: string, from: number, to: number, enter: string) {
  const hidden = `opacity:0;transform:${enter}`;
  return (
    `@keyframes ${name}{0%,${pct(from)}{${hidden}}` +
    `${pct(from + 3)},${pct(to)}{opacity:1;transform:none}` +
    `${pct(Math.min(to + 3, 100))},100%{opacity:0;transform:none}}`
  );
}

export const appKf = {
  progress: "app-progress",
  rider: "app-rider",
  banner: "app-banner",
  /** Chat message i (0-based). */
  message: (i: number) => `app-message-${i}`,
  /** The typing indicator before message `typingBefore`. */
  typing: "app-typing",
  dot: "app-typing-dot",
};

/** Chat message i appears at chatStart(i); the rider types before one of them. */
const chatStart = (i: number) => 10 + i * 14;
export const TYPING_BEFORE = 2;

export function appLoopCss(messageCount: number, trackLength: number) {
  const css: string[] = [
    // The progress bar grows from a fifth to four fifths, holds, then resets.
    `@keyframes ${appKf.progress}{0%,8%{transform:scaleX(.2)}72%,94%{transform:scaleX(.8)}100%{transform:scaleX(.2)}}`,
    // The rider marker rides the end of the bar.
    `@keyframes ${appKf.rider}{0%,8%{transform:translateX(${trackLength * 0.2}px)}72%,94%{transform:translateX(${trackLength * 0.8}px)}100%{transform:translateX(${trackLength * 0.2}px)}}`,
    windowFrames(appKf.banner, 30, 62, "translateY(-90px)"),
    `@keyframes ${appKf.dot}{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-3px)}}`,
  ];

  for (let i = 0; i < messageCount; i++) {
    css.push(windowFrames(appKf.message(i), chatStart(i), CHAT_END, "translateY(10px)"));
  }
  // Typing shows in the slot of the message it comes before, and gives way to it.
  const typingAt = chatStart(TYPING_BEFORE);
  css.push(
    `@keyframes ${appKf.typing}{0%,${pct(typingAt - 9)}{opacity:0}${pct(typingAt - 7)},${pct(typingAt)}{opacity:1}${pct(typingAt + 1)},100%{opacity:0}}`,
  );
  return css.join("");
}

/** Style for a .track-anim element playing `name`. */
export function appAnim(
  name: string,
  seconds: number,
  { easing = "var(--ease-out-quart)", delay = 0 }: { easing?: string; delay?: number } = {},
) {
  return {
    "--track-anim": `${name} ${seconds}s ${easing} ${delay}s infinite`,
  } as CSSProperties;
}
