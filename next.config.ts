import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cloudflare Pages serves the files in `out`. There is no Next server.
  output: "export",
  images: { unoptimized: true },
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
