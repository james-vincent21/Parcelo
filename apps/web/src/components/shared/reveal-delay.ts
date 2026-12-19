import type { CSSProperties } from "react";

/**
 * Delay for a reveal-* animation, in ms after its <Reveal> enters the view.
 * Kept out of reveal.tsx: that is a client module, and server components can't
 * call functions exported from one.
 */
export const revealDelay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;
