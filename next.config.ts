import type { NextConfig } from "next";

// Response headers every page gets. A full Content-Security-Policy is left
// out on purpose: Next injects inline scripts, so it needs a nonce rollout.
export const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // The address picker uses geolocation, so it stays allowed for this origin
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), geolocation=(self)" },
];

// The storefront is multi-tenant at runtime
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Lighthouse and browsers get metadata (description) in <head>, not streamed into <body>.
  htmlLimitedBots: /.*/,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // The terms left the policies tabs for a page of their own; old links still land on them
  async redirects() {
    return [
      {
        source: "/help/policies",
        has: [{ type: "query", key: "tab", value: "terms" }],
        destination: "/terms-and-conditions",
        permanent: false,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  images: {
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.themealdb.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "cxvrtmdsxfwhhmwnazos.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
