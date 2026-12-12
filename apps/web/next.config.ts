import type { NextConfig } from "next";
import { existsSync } from "node:fs";

// The root .env is shared with the backend. Load it so EXAMPLE and AGENT_URL work here too.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const nextConfig: NextConfig = {
  // Lets a phone on the same Wi-Fi open the dev server (http://<laptop-ip>:3000) for demos.
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*"],
  // The shared types package is TypeScript source, so Next compiles it.
  transpilePackages: ["@adk/shared"],
  // Which app config the dashboard shows (lib/app-config.ts). Empty = your own app.config.ts.
  env: { EXAMPLE: process.env.EXAMPLE ?? "" },
  // The browser calls the backend at /agent/... on this same server, and Next forwards it.
  // One port to open, no CORS, and it works from a phone or behind any host.
  async rewrites() {
    return [{ source: "/agent/:path*", destination: `${process.env.AGENT_URL ?? "http://localhost:4000"}/:path*` }];
  },
  cacheComponents: true,
  partialPrefetching: true,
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
