"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Wraps the rendered reference and makes each code block's "Copy" button
 * work. The article is server-rendered HTML, so one listener here handles
 * every button (real <button>s, so keyboard users get them too).
 */
export function CopyCode({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const onClick = async (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-copy]");
      const code = button?.closest("figure")?.querySelector("code")?.textContent;
      if (!button || code == null) return;
      try {
        await navigator.clipboard.writeText(code);
        button.textContent = "Copied";
      } catch {
        button.textContent = "Press Ctrl+C";
      }
      const timer = setTimeout(() => {
        button.textContent = "Copy";
        timers.delete(timer);
      }, 1600);
      timers.add(timer);
    };

    root.addEventListener("click", onClick);
    return () => {
      root.removeEventListener("click", onClick);
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
