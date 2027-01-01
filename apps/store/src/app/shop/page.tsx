import type { Metadata } from "next";
import { ShopView, type Filters } from "@/components/shop/shop-view";
import { findProducts, getFacets } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Shop all perfumes",
  description: "Browse perfumes by brand, size, scent and price.",
};

const PER_PAGE = 24;
type Param = string | string[] | undefined;
const one = (v: Param) => (typeof v === "string" ? v : "");
/** A filter with several choices is in the address once for each: ?family=Woody&family=Fresh */
const many = (v: Param) => [...new Set([v ?? []].flat().filter(Boolean))].slice(0, 30);
/** A price or a size. Anything else in the address is ignored. */
const amount = (v: string) => (Number(v) > 0 && Number(v) < 100000 ? Number(v) : null);

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const params = await searchParams;
  const filters: Filters = {
    q: one(params.q).slice(0, 80),
    brand: one(params.brand),
    category: one(params.category),
    families: many(params.family),
    types: many(params.type),
    notes: many(params.note),
    collections: many(params.collection),
    ml: many(params.ml).map(amount).filter((n) => n !== null && Number.isInteger(n)) as number[],
    max: amount(one(params.max)),
    inStock: params.stock === "1",
    sort: (["low", "high"] as const).find((s) => s === params.sort) ?? "newest",
    page: Math.min(10000, Math.max(1, Math.floor(Number(one(params.page)) || 1))),
  };
  const [{ products, total }, facets] = await Promise.all([findProducts({ ...filters, perPage: PER_PAGE }), getFacets(filters)]);
  return <ShopView products={products} total={total} facets={facets} pages={Math.max(1, Math.ceil(total / PER_PAGE))} filters={filters} />;
}
