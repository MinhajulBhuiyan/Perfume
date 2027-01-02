import type { Metadata } from "next";
import { SHOP } from "@/components/shop/filters";
import { isPlain, Listing, PER_PAGE, readFilters } from "@/components/shop/listing";
import { findProducts } from "@/lib/catalog";
import { categoryTitle, HIDDEN, listDescription, pageMeta } from "@/lib/seo";

/** Search engines get the whole shop, each category, and their pages. A search or a filter shows the same perfumes once more. */
export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  const filters = readFilters(await searchParams);
  const { category, page } = filters;
  const title = category ? categoryTitle(category) : "Shop all perfumes";
  // If the database cannot be reached, the page itself says so.
  const description = await listDescription(category ? categoryTitle(category).toLowerCase() : "perfumes", { category }).catch(() => "Browse perfumes by brand, size, scent and price.");
  const total = page > 1 || category ? await findProducts({ ...filters, perPage: PER_PAGE }).then((r) => r.total, () => 1) : 1;
  const own = isPlain(filters, SHOP, { category }) && total > (page - 1) * PER_PAGE;
  const path = `/shop${category ? `?category=${encodeURIComponent(category)}` : ""}${page > 1 ? `${category ? "&" : "?"}page=${page}` : ""}`;
  const meta = await pageMeta({ title: title + (page > 1 ? `, page ${page}` : ""), description: `${page > 1 ? `Page ${page}. ` : ""}${description}`, path });
  return own ? meta : { ...meta, alternates: undefined, robots: HIDDEN };
}

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  return <Listing page={SHOP} filters={readFilters(await searchParams)} />;
}
