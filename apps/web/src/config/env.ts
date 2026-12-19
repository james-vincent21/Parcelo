/**
 * Typed access to environment variables.
 *
 * NEXT_PUBLIC_* values are inlined into the browser bundle at build time, so each
 * one must be read with a literal `process.env.NEXT_PUBLIC_...` expression
 * (Next.js cannot inline `process.env[name]`).
 *
 * In development a missing value falls back to a local default. In a production
 * build it throws, so a misconfigured deploy fails loudly instead of shipping
 * links to localhost.
 */
function read(name: string, value: string | undefined, devDefault: string): string {
  if (value) return value;
  if (process.env.NODE_ENV !== "production") return devDefault;
  throw new Error(`Missing environment variable ${name}. See .env.example.`);
}

export const env = {
  siteUrl: read("NEXT_PUBLIC_SITE_URL", process.env.NEXT_PUBLIC_SITE_URL, "http://localhost:3000"),
  apiUrl: read(
    "NEXT_PUBLIC_API_URL",
    process.env.NEXT_PUBLIC_API_URL,
    "http://localhost:4000/api/v1",
  ),
  socketUrl: read(
    "NEXT_PUBLIC_SOCKET_URL",
    process.env.NEXT_PUBLIC_SOCKET_URL,
    "http://localhost:4000",
  ),
} as const;
