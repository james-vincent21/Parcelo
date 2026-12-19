import type { CSSProperties } from "react";

/**
 * Keyframes for the tracking preview's live demo: one parcel moving through
 * every status, on a loop. Generated from the number of statuses so the
 * timing can't drift out of step with the data.
 *
 * Timeline (percent of one cycle): status i starts at i × STEP; the last one
 * (Delivered) holds until HOLD_END, then everything fades back to the start.
 */
export const LOOP_SECONDS = 13;
const STEP = 16;
const HOLD_END = 92;
const FADE = 1.5;

/** When status `i` begins, in percent of the cycle. */
export const stageStart = (i: number) => i * STEP;

const frames = (stops: [number, string][]) =>
  stops.map(([at, css]) => `${+at.toFixed(2)}%{${css}}`).join("");

/**
 * Visible only from `start` to `end` (percent). `--off` is the opacity when
 * not visible (default 0), so the same frames also dim instead of hide.
 */
function windowFrames(name: string, start: number, end: number) {
  const off = "opacity:var(--off,0)";
  const stops: [number, string][] = [[0, off]];
  if (start > 0) stops.push([start, off]);
  stops.push([start + FADE, "opacity:1"], [end, "opacity:1"], [end + FADE, off], [100, off]);
  return `@keyframes ${name}{${frames(stops)}}`;
}

export const kf = {
  /** Status i is the current one. */
  current: (i: number) => `tp-current-${i}`,
  /** Status i has been reached (it stays reached until the loop restarts). */
  reached: (i: number) => `tp-reached-${i}`,
  /** Status i is completed (the next one has started; the last on arrival). */
  done: (i: number) => `tp-done-${i}`,
  progress: "tp-progress",
  /** The ETA line before delivery, and the "Delivered at" line after. */
  beforeDelivery: "tp-before-delivery",
  afterDelivery: "tp-after-delivery",
  /** The rider's message, from status `messageAt` until delivery. */
  message: "tp-message",
};

export function trackingLoopCss(count: number, messageAt: number) {
  const last = count - 1;
  const end = (i: number) => (i < last ? stageStart(i + 1) : HOLD_END);
  const css: string[] = [];

  for (let i = 0; i < count; i++) {
    css.push(windowFrames(kf.current(i), stageStart(i), end(i)));
    css.push(windowFrames(kf.reached(i), stageStart(i), HOLD_END));
    css.push(windowFrames(kf.done(i), i < last ? stageStart(i + 1) : stageStart(last), HOLD_END));
  }

  // The red line reaches dot i as status i starts, then waits there.
  const progress: [number, string][] = [[0, "transform:scaleY(0)"]];
  for (let i = 1; i <= last; i++) {
    progress.push([stageStart(i) - 3, `transform:scaleY(${(i - 1) / last})`]);
    progress.push([stageStart(i), `transform:scaleY(${i / last})`]);
  }
  progress.push([HOLD_END, "transform:scaleY(1)"], [HOLD_END + 4, "transform:scaleY(0)"]);
  progress.push([100, "transform:scaleY(0)"]);
  css.push(`@keyframes ${kf.progress}{${frames(progress)}}`);

  css.push(windowFrames(kf.beforeDelivery, 0, stageStart(last)));
  css.push(windowFrames(kf.afterDelivery, stageStart(last), HOLD_END));

  const hidden = "opacity:0;transform:translateY(10px) scale(0.92)";
  const shown = "opacity:1;transform:none";
  const at = stageStart(messageAt);
  css.push(
    `@keyframes ${kf.message}{${frames([
      [0, hidden],
      [at, hidden],
      [at + 3, shown],
      [stageStart(last) - 2, shown],
      [stageStart(last) + 1, hidden],
      [100, hidden],
    ])}}`,
  );

  return css.join("\n");
}

/**
 * Runs one of the loop's keyframes on an element with the `track-anim` class
 * (globals.css: only with motion allowed, and only once its <Reveal> is in
 * view, so the loop starts from the top when it's first seen).
 */
export const loop = (name: string, off?: number) =>
  ({
    "--track-anim": `${name} ${LOOP_SECONDS}s linear infinite`,
    ...(off !== undefined && { "--off": off }),
  }) as CSSProperties;
