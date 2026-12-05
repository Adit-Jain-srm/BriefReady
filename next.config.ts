import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Dynamic Azure analysis is request-bound; keep the App Router simple for MVP.
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
