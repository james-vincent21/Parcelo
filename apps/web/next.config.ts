import type { NextConfig } from "next";

/**
 * Where the Express API runs, seen from this server. The browser always calls
 * /api/* on this site's own origin, so auth cookies stay first-party and no
 * CORS is needed; Next.js forwards those requests to the API. In production
 * nginx sends /api/* straight to the API, and this rewrite is the fallback.
 */
const apiOrigin = process.env.API_ORIGIN ?? "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  // Cache Components: pages are static by default; dynamic parts stream in.
  cacheComponents: true,
  partialPrefetching: true,

  // Wrong <Link href> paths become TypeScript errors instead of 404s in production.
  typedRoutes: true,

  // Don't advertise the framework in response headers.
  poweredByHeader: false,

  // Workspace packages ship TypeScript source.
  transpilePackages: ["@parcelo/shared"],

  images: {
    // Profile photos from Google accounts.
    remotePatterns: [{ protocol: "https", hostname: "lh3.googleusercontent.com", pathname: "/**" }],
  },

  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Riders need GPS (self only); nothing needs the camera or mic yet.
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
