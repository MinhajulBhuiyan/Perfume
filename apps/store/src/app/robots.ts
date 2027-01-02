import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

// Everything may be read. What must not be in a search engine says so itself (X-Robots-Tag in next.config.ts, and the switch in the
// panel): a page that is closed here could still be shown, because the search engine never reads that it should not be.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${brand.address}/sitemap.xml` };
}
