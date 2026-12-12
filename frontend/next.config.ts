import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ["pdf-parse"], // KERROTAAN NEXT.JS ETTÄ TÄTÄ KÄYTETÄÄN ILMAN OPTIMOINTIA > SUORAAN NODE_MODULESSISTA
  outputFileTracingIncludes: { "/**/*": ["./node_modules/pdf-parse/**/*"] },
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
};

export default nextConfig;
