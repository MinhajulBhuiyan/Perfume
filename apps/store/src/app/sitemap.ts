import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";
import { getBrands, getIndex, getLists } from "@/lib/catalog";
import { main } from "@/lib/parts";

/** Every page for search engines. When something cannot be read there is an error and not a shorter list: they ask again later. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, brands, { categories }] = await main("sitemap", Promise.all([getIndex(), getBrands(), getLists()]));
  const own = (e: { slug: string; canonical_url: string }) => !e.canonical_url || e.canonical_url === `${brand.address}/product/${e.slug}`;
  return [
    "", "/shop", "/brands",
    ...categories.map((c) => `/shop?category=${encodeURIComponent(c)}`),
    ...brands.map((b) => `/brands/${b.slug}`),
    ...products.filter(own).map((p) => `/product/${p.slug}`), // not one whose main address is another page
  ].map((path) => ({ url: brand.address + path }));
}
