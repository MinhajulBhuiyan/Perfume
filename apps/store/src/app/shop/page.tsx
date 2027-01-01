import type { Metadata } from "next";
import { ShopView, type Filters } from "@/components/shop/shop-view";
import { findProducts } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Shop all perfumes",
  description: "Browse perfumes by brand, category and price.",
};

const PER_PAGE = 24;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const params = await searchParams;
  const filters: Filters = {
    q: one(params.q).slice(0, 80),
    brand: one(params.brand),
    category: one(params.category),
    max: Number(one(params.max)) || null,
    sort: (["low", "high"] as const).find((s) => s === params.sort) ?? "newest",
    page: Math.max(1, Math.floor(Number(one(params.page)) || 1)),
  };
  const { products, total } = await findProducts({
    q: filters.q,
    brand: filters.brand,
    category: filters.category,
    maxPrice: filters.max ?? undefined,
    sort: filters.sort,
    page: filters.page,
    perPage: PER_PAGE,
  });
  return <ShopView products={products} total={total} pages={Math.max(1, Math.ceil(total / PER_PAGE))} filters={filters} />;
}
