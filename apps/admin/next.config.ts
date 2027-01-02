import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Makes the invoice. It reads its own files, so it is used as it is.
  serverExternalPackages: ["pdfkit"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  // A picture is sent to the panel itself, which checks it: at most 4 MB (packages/shared/src/picture.ts). Normal is 1 MB.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  // The panel must not be shown inside another website, nor in a search engine.
  headers: async () => [
    { source: "/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "same-origin" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
  ],
};

export default nextConfig;
