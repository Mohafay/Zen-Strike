import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native / heavy server-only modules stay out of the bundle.
  serverExternalPackages: ["better-sqlite3", "playwright", "node-cron"],
  // This app lives in a subfolder of the landing-page repo; keep Next scoped to it.
  outputFileTracingRoot: process.cwd(),
  turbopack: { root: process.cwd() },
};

export default nextConfig;
