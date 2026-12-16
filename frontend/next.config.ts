import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components: pages are static by default; dynamic parts stream in.
  cacheComponents: true,
  partialPrefetching: true,

  // Wrong <Link href> paths become TypeScript errors instead of 404s in production.
  typedRoutes: true,

  // Don't advertise the framework in response headers.
  poweredByHeader: false,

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
