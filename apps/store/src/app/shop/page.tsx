import type { Metadata } from "next";
import { ShopView } from "@/components/shop/shop-view";
import { countFilters, noFilters, shopHref, type Filters } from "@/components/shop/filters";
import { categoryName } from "@/data/products";
import { findProducts, getFacets, getNoResults, getPlace } from "@/lib/catalog";
import { extra, main } from "@/lib/parts";
import { categoryTitle, HIDDEN, listDescription, pageMeta } from "@/lib/seo";

const PER_PAGE = 24;
type Param = string | string[] | undefined;
const one = (v: Param) => (typeof v === "string" ? v : "");
/** A filter with several choices is in the address once for each: ?family=Woody&family=Fresh */
const many = (v: Param) => [...new Set([v ?? []].flat().filter(Boolean))].slice(0, 30);
/** A price or a size. Anything else in the address is ignored. */
const amount = (v: string) => (Number(v) > 0 && Number(v) < 100000 ? Number(v) : null);

const readFilters = (params: Record<string, Param>): Filters => ({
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
});

/** Search engines get the whole shop, each category, and their pages. A search or a filter shows the same perfumes once more. */
export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  const filters = readFilters(await searchParams);
  const { category, page } = filters;
  const title = category ? categoryTitle(category) : "Shop all perfumes";
  const only = { ...noFilters, q: "", sort: "newest", category, page } satisfies Filters;
  // If the database cannot be reached, the page itself says so.
  const description = await listDescription(category ? categoryTitle(category).toLowerCase() : "perfumes", { category }).catch(() => "Browse perfumes by brand, size, scent and price.");
  const total = page > 1 || category ? await findProducts({ ...filters, perPage: PER_PAGE }).then((r) => r.total, () => 1) : 1;
  const own = shopHref(only) === shopHref(filters) && total > (page - 1) * PER_PAGE;
  const path = `/shop${category ? `?category=${encodeURIComponent(category)}` : ""}${page > 1 ? `${category ? "&" : "?"}page=${page}` : ""}`;
  const meta = await pageMeta({ title: title + (page > 1 ? `, page ${page}` : ""), description: `${page > 1 ? `Page ${page}. ` : ""}${description}`, path });
  return own ? meta : { ...meta, alternates: undefined, robots: HIDDEN };
}

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const filters = readFilters(await searchParams);
  const { regions, countries } = filters;
  const [{ products, total }, facets, place] = await Promise.all([
    main("shop, the list of products", findProducts({ ...filters, perPage: PER_PAGE })),
    extra("shop, filters", getFacets(filters)),
    regions.length === 1 ? extra("shop, about the region", getPlace("regions", regions[0])) : countries.length === 1 ? extra("shop, about the country", getPlace("countries", countries[0])) : undefined,
  ]);
  const help = total ? undefined : await extra("shop, help when nothing is found", getNoResults(filters.q, countFilters(filters) > 0));
  return <ShopView place={place} help={help} products={products} total={total} facets={facets} pages={Math.max(1, Math.ceil(total / PER_PAGE))} filters={filters} />;
}
