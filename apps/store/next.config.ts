import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Makes the invoice. It reads its own files, so it is used as it is.
  serverExternalPackages: ["pdfkit"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  // Never in a search engine, whatever the switch in the operator panel says.
  headers: async () => ["/account/:path*", "/checkout", "/order/:path*", "/compare"].map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex" }] })),
};

export default nextConfig;
