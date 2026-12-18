import type { NextConfig } from "next";

const BACKEND_ORIGIN =
  process.env.ASUPIN_BACKEND_ORIGIN || "https://asupinbe.nawf.dev";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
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
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${BACKEND_ORIGIN}/api/v1/:path*`,
      },
      {
        source: "/api/health",
        destination: `${BACKEND_ORIGIN}/health`,
      },
      {
        source: "/api/ready",
        destination: `${BACKEND_ORIGIN}/ready`,
      },
    ];
  },
};

export default nextConfig;
