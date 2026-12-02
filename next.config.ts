import type { NextConfig } from "next";

/** Sites allowed to frame /embed/* (ES articles). Read at build time. */
const embedAncestors = (process.env.EMBED_ALLOWED_ORIGINS || "https://*.essentiallysports.com https://essentiallysports.com")
  .split(/[\s,]+/)
  .filter(Boolean)
  .join(" ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Server-only drivers stay as runtime requires instead of being bundled.
  serverExternalPackages: ["pg"],
  async redirects() {
    return [{ source: "/", destination: "/fanpulse", permanent: false }];
  },
  async headers() {
    return [
      {
        // Widgets may be framed by ES articles only.
        source: "/embed/:path*",
        headers: [{ key: "Content-Security-Policy", value: `frame-ancestors 'self' ${embedAncestors}` }],
      },
      {
        // Every other page refuses to be framed (clickjacking protection).
        source: "/((?!embed/).*)",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        source: "/embed.js",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600" }, { key: "Access-Control-Allow-Origin", value: "*" }],
      },
    ];
  },
};

export default nextConfig;
