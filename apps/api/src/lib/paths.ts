import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * A folder of apps/api (such as assets/email or db/migrations), found by
 * walking up from this file. It works from src/lib (development) and from
 * dist/ (the built server).
 */
export function findApiDir(...segments: string[]): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, ...segments);
    if (existsSync(candidate)) return candidate;
    dir = dirname(dir);
  }
  throw new Error(`Not found: expected apps/api/${segments.join("/")}.`);
}
