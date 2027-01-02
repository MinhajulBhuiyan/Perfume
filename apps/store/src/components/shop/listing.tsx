import { categoryName } from "@/data/products";
import { findProducts, getFacets, getNoResults, getPlace } from "@/lib/catalog";
import { extra, main } from "@/lib/parts";
import { countFilters, noFilters, SHOP, shopHref, type Filters, type ListPage } from "./filters";
import { ShopView } from "./shop-view";

// What the shop, a brand, Gifting and Sale have in common: the address says what is shown, and the server reads only that page.

export const PER_PAGE = 24;
type Param = string | string[] | undefined;
const one = (v: Param) => (typeof v === "string" ? v : "");
/** A filter with several choices is in the address once for each: ?family=Woody&family=Fresh */
const many = (v: Param) => [...new Set([v ?? []].flat().filter(Boolean))].slice(0, 30);
/** A price or a size. Anything else in the address is ignored. */
const amount = (v: string) => (Number(v) > 0 && Number(v) < 100000 ? Number(v) : null);

export const readFilters = (params: Record<string, Param>, { own }: ListPage = SHOP): Filters => ({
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
  sale: false,
  sort: (["low", "high"] as const).find((s) => s === params.sort) ?? "newest",
  page: Math.min(10000, Math.max(1, Math.floor(Number(one(params.page)) || 1))),
  ...own,
});

/** Is this only a page of the list itself? A search or a filter shows the same perfumes once more. keep: a filter that makes a page of its own. */
export function isPlain(filters: Filters, page: ListPage, keep: Partial<Filters> = {}) {
  return shopHref({ ...noFilters, q: "", sort: "newest", page: filters.page, ...keep, ...page.own }, page) === shopHref(filters, page);
}

type Props = { page: ListPage; filters: Filters; head?: React.ReactNode; foot?: React.ReactNode };

export async function Listing({ page, filters, head, foot }: Props) {
  const { regions, countries } = filters;
  const [{ products, total }, facets, place] = await Promise.all([
    main(`${page.path.slice(1)}, the list of products`, findProducts({ ...filters, perPage: PER_PAGE })),
    extra(`${page.path.slice(1)}, filters`, getFacets(filters)),
    regions.length === 1 ? extra("shop, about the region", getPlace("regions", regions[0])) : countries.length === 1 ? extra("shop, about the country", getPlace("countries", countries[0])) : undefined,
  ]);
  const help = total ? undefined : await extra("shop, help when nothing is found", getNoResults(filters.q, countFilters(filters, page) > 0));
  return <ShopView list={page} head={head} foot={foot} place={place} help={help} products={products} total={total} facets={facets} pages={Math.max(1, Math.ceil(total / PER_PAGE))} filters={filters} />;
}
