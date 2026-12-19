"use client";

import { useEffect, useState } from "react";

const KEY = "parcelo:admin-seen";
type Seen = Record<string, number>;

function read(): Seen | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Seen | null;
  } catch {
    return null;
  }
}

/**
 * "New since you last looked" for totals that only grow (accounts, sign-ins):
 * remembers, in this browser, the total each tab had when staff last opened
 * it. The first visit counts everything as seen.
 */
export function useSeenCounts(totals: Seen | null, viewing: string): Seen {
  const [seen, setSeen] = useState<Seen | null>(null);

  useEffect(() => {
    if (!totals) return;
    const stored = read() ?? {};
    const next = { ...stored };
    for (const [name, total] of Object.entries(totals)) {
      // Never seen this one, or watching it right now: all of it is seen.
      if (next[name] === undefined || name === viewing || next[name] > total) next[name] = total;
    }
    localStorage.setItem(KEY, JSON.stringify(next));
    void Promise.resolve().then(() => setSeen(next));
  }, [totals, viewing]);

  const fresh: Seen = {};
  for (const [name, total] of Object.entries(totals ?? {})) {
    fresh[name] = seen ? Math.max(0, total - (seen[name] ?? total)) : 0;
  }
  return fresh;
}
