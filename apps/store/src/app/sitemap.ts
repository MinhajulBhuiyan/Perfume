import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";
import { getBrands, getGiftTypes, getIndex, getLists, getPageLinks, getSale } from "@/lib/catalog";
import { main } from "@/lib/parts";

/** Every page for search engines. When something cannot be read there is an error and not a shorter list: they ask again later. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, brands, { categories }, pages, gifts, sale] = await main("sitemap", Promise.all([getIndex(), getBrands(), getLists(), getPageLinks(), getGiftTypes(), getSale()]));
  const own = (e: { slug: string; canonical_url: string }) => !e.canonical_url || e.canonical_url === `${brand.address}/product/${e.slug}`;
  return [
    "", "/shop", "/brands", "/new",
    ...(gifts.length ? ["/gifting"] : []),
    ...(sale.length ? ["/sale"] : []), // not a page without anything on it
    ...categories.map((c) => `/shop?category=${encodeURIComponent(c)}`),
    ...brands.map((b) => `/brands/${b.slug}`),
    ...pages.map((p) => `/${p.slug}`),
    ...products.filter(own).map((p) => `/product/${p.slug}`), // not one whose main address is another page
  ].map((path) => ({ url: brand.address + path }));
}
