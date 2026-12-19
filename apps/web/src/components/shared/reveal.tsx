"use client";

import { useEffect, useRef, type ComponentProps } from "react";

/**
 * Plays an entrance once this block scrolls into view. It only flags itself
 * with data-revealed; the animations are plain CSS (globals.css, "Scroll
 * reveal"), picked with classes on the element itself or its children:
 *   reveal-up · reveal-pop · reveal-grow(-y) · reveal-word · reveal-lane
 * Stagger them with style={revealDelay(ms)} (./reveal-delay). Don't nest Reveals.
 *
 * The flag is set on the DOM node directly, so revealing never re-renders.
 */
export function Reveal({ children, ...props }: ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        node.dataset.revealed = "";
        observer.disconnect();
      },
      // Wait until it is a little way up the screen, not just touching the edge.
      { rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} data-reveal="" {...props}>
      {children}
    </div>
  );
}
