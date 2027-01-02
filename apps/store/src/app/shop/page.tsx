import type { Metadata } from "next";
import { ShopView } from "@/components/shop/shop-view";
import { countFilters, type Filters } from "@/components/shop/filters";
import { categoryName } from "@/data/products";
import { findProducts, getFacets, getNoResults, getPlace } from "@/lib/catalog";
import { extra, main } from "@/lib/parts";

export const metadata: Metadata = {
  title: "Shop all perfumes",
  description: "Browse perfumes by brand, place, size, scent and price.",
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
    category: categoryName(one(params.category)),
    families: many(params.family),
    types: many(params.type),
    notes: many(params.note),
    collections: many(params.collection),
    countries: many(params.country),
    regions: many(params.region),
    concentrations: many(params.concentration),
    seasons: many(params.season),
    occasions: many(params.occasion),
    ml: many(params.ml).map(amount).filter((n) => n !== null && Number.isInteger(n)) as number[],
    max: amount(one(params.max)),
    inStock: params.stock === "1",
    sort: (["low", "high"] as const).find((s) => s === params.sort) ?? "newest",
    page: Math.min(10000, Math.max(1, Math.floor(Number(one(params.page)) || 1))),
  };
  const { regions, countries } = filters;
  const [{ products, total }, facets, place] = await Promise.all([
    main("shop, the list of products", findProducts({ ...filters, perPage: PER_PAGE })),
    extra("shop, filters", getFacets(filters)),
    regions.length === 1 ? extra("shop, about the region", getPlace("regions", regions[0])) : countries.length === 1 ? extra("shop, about the country", getPlace("countries", countries[0])) : undefined,
  ]);
  const help = total ? undefined : await extra("shop, help when nothing is found", getNoResults(filters.q, countFilters(filters) > 0));
  return <ShopView place={place} help={help} products={products} total={total} facets={facets} pages={Math.max(1, Math.ceil(total / PER_PAGE))} filters={filters} />;
}
