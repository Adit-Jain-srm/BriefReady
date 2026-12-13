import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/app/projects", destination: "/projects", permanent: true }];
  },
  // pdfkit loads standard fonts from its package dir; keep it external so
  // Helvetica* files remain resolvable at runtime (also registerStdFonts in export).
  serverExternalPackages: ["pdfkit", "fontkit", "png-js", "linebreak", "@libsql/client"],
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
