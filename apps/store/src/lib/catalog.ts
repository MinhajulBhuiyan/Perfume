import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import * as shop from "@perfume/shared/server";
import type { Choice, Entry, ShopFilters, ShopQuery } from "@perfume/shared/server";
import { readSite, type Featured, type PageSlug, type Site } from "@perfume/shared/site";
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

/** How many products are for sale. */
export async function getTotal() {
  await connection();
  return (await shopIndex()).length;
}

/** The products of these picks from the short list. One question, however many picks there are. */
async function read(picks: Entry[][]): Promise<Product[][]> {
  const slugs = [...new Set(picks.flat().map((e) => e.slug))].sort();
  const parts = Array.from({ length: Math.ceil(slugs.length / 100) }, (_, i) => shopFind({ slugs: slugs.slice(i * 100, (i + 1) * 100), perPage: 100 }));
  const products = new Map((await Promise.all(parts)).flatMap((p) => p.products).map((p) => [p.slug, p]));
  return picks.map((pick) => pick.flatMap((e) => products.get(e.slug) ?? []));
}

/** These first, and otherwise in the order they were in. */
const first = (list: Entry[], key: "featured" | "best_seller") => [...list.filter((e) => e[key]), ...list.filter((e) => !e[key])];

/** The home page: new arrivals and the cheap ones, featured products first, and the newest product of each category. */
export async function getShelves(names: string[]) {
  await connection();
  const index = await shopIndex();
  const inCategory = names.map((name) => index.filter((e) => e.categories.includes(name)));
  const [newest, cheap, ...pictures] = await read([
    first(index, "featured").slice(0, 8),
    first(index.filter((e) => e.from_price <= 10), "featured").slice(0, 4),
    ...inCategory.map((list) => list.slice(0, 1)),
  ]);
  return { newest, cheap, categories: names.map((name, i) => ({ name, total: inCategory[i].length, product: pictures[i][0] })).filter((c) => c.product) };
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
/** The owner's own texts and pictures, the published pages and the banner. When they cannot be read: as they were before, and at first as in the code. */
export const getSite = cache(async (): Promise<Site & { name: string; tagline: string }> => {
  await connection();
  last = (await extra("every page, the owner's own texts, pictures, page links and banner", shopSite())) ?? { ...last, banner: undefined };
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

/** The featured row of the home page: the owner's choice in that order, or the newest of a collection. Only what is for sale. */
export async function getFeatured({ products, collection }: Featured): Promise<Product[]> {
  await connection();
  if (products.length) {
    const index = await shopIndex();
    return (await read([products.flatMap((id) => index.find((e) => e.id === id) ?? [])]))[0];
  }
  return collection ? (await shopFind({ collections: [collection], perPage: 8 })).products : [];
}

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

const PER_WORD = 8; // the ovals are laid out in groups of eight

/** The words of the oval section and the newest products of each. A word needs two products, one for each side. */
export async function getOrvelGroups() {
  const [{ orvel }, index] = await Promise.all([getLists(), shopIndex()]);
  const groups = await read([index.filter((e) => e.family !== ""), ...orvel.map((family) => index.filter((e) => e.families.includes(family)))].map((list) => list.slice(0, PER_WORD)));
  return groups.map((products, i) => ({ word: i ? orvel[i - 1] : "New In", products })).filter((g) => g.products.length > 1);
}
