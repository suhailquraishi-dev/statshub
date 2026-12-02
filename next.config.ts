import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Server-only drivers stay as runtime requires instead of being bundled.
  serverExternalPackages: ["pg"],
  async redirects() {
    return [{ source: "/", destination: "/fanpulse", permanent: false }];
  },
};

export default nextConfig;
