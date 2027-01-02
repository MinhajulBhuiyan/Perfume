import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import * as shop from "@perfume/shared/server";
import type { Choice, Entry, ShopFilters, ShopQuery } from "@perfume/shared/server";
import { readSite, type PageSlug, type Site, type TabPicks } from "@perfume/shared/site";
import type { Product } from "@/data/products";
import { brand } from "@/config/brand";
import { remember } from "./memory";
import { extra } from "./parts";

// Everything is read when a visitor asks for it, never at build time, and remembered for less than a minute.
const shopFind = remember("find", shop.shopFind);
const shopIndex = remember("index", shop.shopIndex);
const shopFacets = remember("facets", shop.shopFacets);
const shopProduct = remember("product", shop.shopProduct);
const shopLists = remember("lists", shop.shopLists);
const shopBrands = remember("brands", shop.shopBrands);
const shopPlace = remember("place", shop.shopPlace);
const shopClose = remember("close", shop.shopClose);
const shopSuggest = remember("suggest", shop.shopSuggest);
const shopCheckout = remember("checkout", shop.shopCheckout);
const shopSite = remember("site", shop.shopSite);
const shopSale = remember("sale", shop.shopSale);
const shopBest = remember("best", shop.shopBest);
const shopPage = remember("page", shop.shopPage);

export async function findProducts(query: ShopQuery) {
  await connection();
  return shopFind(query);
}

/** The short list of everything that is for sale. */
export async function getIndex() {
  await connection();
  return shopIndex();
}

/** The product types that are gifts, as the owner calls them. Only products with such a type are on the page Gifting: never a guess from a name. */
const isGift = (e: Entry) => /\bgift/i.test(e.type);
export async function getGiftTypes() {
  return [...new Set((await getIndex()).filter(isGift).map((e) => e.type))];
}

/** The ids of what is on sale now. None when nothing is, or before 0017. */
export async function getSale() {
  await connection();
  return shopSale();
}

/** How many products are for sale, and whether there are gift sets and a sale: for the menu. */
export async function getExtras() {
  const [index, sale] = await Promise.all([getIndex(), extra("every page, is there a sale", getSale())]);
  return { total: index.length, gifts: index.some(isGift), onSale: !!sale?.length };
}

/** The products of these picks from the short list. One question, however many picks there are. */
async function read(picks: Entry[][]): Promise<Product[][]> {
  const slugs = [...new Set(picks.flat().map((e) => e.slug))].sort();
  const parts = Array.from({ length: Math.ceil(slugs.length / 100) }, (_, i) => shopFind({ slugs: slugs.slice(i * 100, (i + 1) * 100), perPage: 100 }));
  const products = new Map((await Promise.all(parts)).flatMap((p) => p.products).map((p) => [p.slug, p]));
  return picks.map((pick) => pick.flatMap((e) => products.get(e.slug) ?? []));
}

/** These first, and otherwise in the order they were in. */
const first = (list: Entry[], key: "featured" | "best_seller" | "new_arrival") => [...list.filter((e) => e[key]), ...list.filter((e) => !e[key])];

const IN_TAB = 4; // without a choice of the owner: one row
/** Is a size that can be bought on sale? */
const onSale = (p: Product) => p.sizes.some((s) => s.was !== null && !s.discontinued);

/** The tabs of the home page. For each: the owner's own choice, or else what its text in the panel says (packages/shared/src/site.ts). */
export async function getTabs(chosen: TabPicks): Promise<Record<keyof TabPicks, Product[]>> {
  await connection();
  const [index, sale, best] = await Promise.all([shopIndex(), extra("home page, what is on sale", shopSale()), extra("home page, what sold most", shopBest())]);
  const known = new Map(index.map((e) => [e.id, e]));
  const of = (ids: string[] = []) => ids.flatMap((id) => known.get(id) ?? []); // only what is for sale
  const ticked = index.filter((e) => e.best_seller);
  const [mine, own, offers, popular, newest] = await read([of(chosen.new), of(chosen.offers), first(of(sale), "featured").slice(0, IN_TAB), of(chosen.best).length ? of(chosen.best) : (ticked.length ? ticked : of(best)).slice(0, IN_TAB), first(index, "new_arrival").slice(0, IN_TAB)]);
  const real = own.filter(onSale); // one whose sale is over is not an offer
  return { new: mine.length ? mine : newest, offers: real.length ? real : offers.filter(onSale), best: popular };
}

/** The newest product of each of these categories, and the newest gift set, for the round pictures. */
export async function getNewestOf(categories: string[]) {
  const index = await getIndex();
  const [gift, ...of] = (await read([index.filter(isGift), ...categories.map((name) => index.filter((e) => e.categories.includes(name)))].map((list) => list.slice(0, 1)))).map(([product]) => product);
  return { of, gift };
}

/** The page New in, in the order of its tab on the home page: the products that the owner ticked, and then the newest. */
export async function getNew(most: number) {
  return (await read([first(await getIndex(), "new_arrival").slice(0, most)]))[0];
}

/** The newest product of each brand, for its picture. */
export async function getBrandPictures(names: string[]) {
  await connection();
  const index = await shopIndex();
  return (await read(names.map((name) => index.filter((e) => e.brand === name).slice(0, 1)))).map(([product]) => product);
}

/** Eight for "You may also like": recommended ones of the same brand, other recommended ones, the same brand, then others. */
export async function getRelated(slug: string, brand: string) {
  await connection();
  const index = first(await shopIndex(), "best_seller").filter((e) => e.slug !== slug);
  const own = brand ? index.filter((e) => e.brand === brand) : [];
  const order = [own.filter((e) => e.recommended), index.filter((e) => e.recommended), own, index].flatMap((list) => list.slice(0, 8));
  return (await read([[...new Set(order)].slice(0, 8)]))[0];
}

let last = readSite({});
/** The owner's own texts and pictures, the published pages and the banners. When they cannot be read: as they were before, and at first as in the code. */
export const getSite = cache(async (): Promise<Site & { name: string; tagline: string }> => {
  await connection();
  last = (await extra("every page, the owner's own texts, pictures, page links and banners", shopSite())) ?? { ...last, banners: [], popup: undefined };
  return { ...last, name: last.business.name || brand.name, tagline: last.business.tagline || brand.tagline };
});

/** The published information pages. Throws when they cannot be read. */
export async function getPageLinks() {
  await connection();
  return (await shopSite()).pages;
}

/** One information page. Undefined while it is a draft. */
export const getPage = cache(async (slug: PageSlug) => {
  await connection();
  return shopPage(slug);
});

/** Is checkout open? The database checks it again when an order is placed. */
export async function getCheckout() {
  await connection();
  return shopCheckout();
}

export async function getFacets(filters: ShopFilters) {
  await connection();
  return shopFacets(filters);
}

export const getProduct = cache(async (slug: string) => {
  await connection();
  return shopProduct(slug);
});

export const getLists = cache(async () => {
  await connection();
  return shopLists();
});

export const getBrands = cache(async () => {
  await connection();
  return shopBrands();
});

/** For the search box: four products, how many matched, and brands, families, notes and places to go to. */
export async function quickSearch(text: string) {
  const q = text.trim().toLowerCase();
  const [found, suggestions] = await Promise.all([shopFind({ q, perPage: 4 }), extra("search box: suggestions", shopSuggest(q))]);
  return { ...found, suggestions: suggestions ?? [] };
}

/** What the panel says about the one region or country that is chosen. */
export async function getPlace(list: "regions" | "countries", name: string) {
  await connection();
  return shopPlace(list, name);
}

export type NoResults = { close: Choice[]; unfiltered: number };

/** Help for a search that found nothing. */
export async function getNoResults(q: string, filtered: boolean): Promise<NoResults> {
  await connection();
  if (!q.trim()) return { close: [], unfiltered: 0 };
  const unfiltered = filtered ? (await shopFind({ q, perPage: 1 })).total : 0;
  return { close: unfiltered ? [] : await shopClose(q), unfiltered };
}

/** The ovals of the home page: the fragrance families that the owner put in order, each with its newest product. No product twice. */
export async function getOvals() {
  const [{ orvel }, index] = await Promise.all([getLists(), shopIndex()]);
  const used = new Set<string>();
  const picks = orvel.slice(0, 4).map((family) => {
    const of = index.filter((e) => e.families.includes(family));
    const pick = of.find((e) => !used.has(e.id)) ?? of[0];
    if (pick) used.add(pick.id);
    return pick ? [pick] : [];
  });
  return (await read(picks)).flatMap(([product], i) => (product ? [{ label: orvel[i], href: `/shop?family=${encodeURIComponent(orvel[i])}`, product }] : []));
}
